import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors({
    origin: [
        'http://localhost:5173',
        'https://vendorguard-ai-cyan.vercel.app'
    ],
    credentials: true
}));

app.use(express.json({ limit: '2mb' }));

const uploadDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir));


// ================= USER SCHEMA =================

const userSchema = new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String,
    role: {
        type: String,
        enum: ['admin', 'manager']
    },
    accountStatus: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'approved'
    },
    approvedAt: Date,
    approvedBy: String
}, { timestamps: true });


// ================= SUPPLIER SCHEMA =================

const supplierSchema = new mongoose.Schema({
    supplierCode: { type: String, unique: true },
    name: { type: String, required: true },
    contactPerson: String,
    email: String,
    phone: String,
    registrationNumber: String,
    category: String,
    location: String,
    address: String,
    delivery: { type: Number, min: 0, max: 100, default: 80 },
    quality: { type: Number, min: 0, max: 100, default: 80 },
    complaints: { type: Number, min: 0, default: 0 },
    financialStability: {
        type: String,
        enum: ['Strong', 'Moderate', 'Weak'],
        default: 'Moderate'
    },
    complianceStatus: {
        type: String,
        enum: ['Compliant', 'Partially Compliant', 'Non-Compliant'],
        default: 'Partially Compliant'
    },
    documents: {
        gst: { type: String, default: 'Pending' },
        licence: { type: String, default: 'Pending' },
        certification: { type: String, default: 'Pending' }
    },
    riskScore: Number,
    riskLevel: String,
    riskReasons: [String],
    status: {
        type: String,
        enum: ['Pending', 'Under Review', 'Approved', 'Rejected', 'Additional Documents Required'],
        default: 'Pending'
    },
    createdBy: String
}, { timestamps: true });


// ================= DOCUMENT SCHEMA =================

const documentSchema = new mongoose.Schema({
    supplierId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Supplier'
    },
    supplierName: String,
    kind: String,
    originalName: String,
    storedName: String,
    mimeType: String,
    size: Number,
    status: {
        type: String,
        enum: ['Pending', 'Verified', 'Rejected'],
        default: 'Pending'
    },
    uploadedBy: String
}, { timestamps: true });


// ================= AUDIT SCHEMA =================

const auditSchema = new mongoose.Schema({
    actor: String,
    role: String,
    action: String,
    supplier: String,
    details: String
}, { timestamps: true });


// ================= MODELS =================

const User = mongoose.model('User', userSchema);
const Supplier = mongoose.model('Supplier', supplierSchema);
const Document = mongoose.model('Document', documentSchema);
const Audit = mongoose.model('Audit', auditSchema);


// ================= RISK ASSESSMENT =================

function assess(s) {
    let score = 0;
    let reasons = [];

    const add = (n, r) => {
        score += n;
        reasons.push(r);
    };

    if (s.documents?.certification !== 'Verified')
        add(35, 'Required certification is not verified (+35)');

    if (s.documents?.gst !== 'Verified')
        add(10, 'GST registration is not verified (+10)');

    if (s.documents?.licence !== 'Verified')
        add(10, 'Business licence is not verified (+10)');

    if (Number(s.complaints || 0) >= 5) {
        const n = Math.min(20, 10 + Math.floor((s.complaints - 5) / 2) * 5);
        add(n, `Repeated quality complaints: ${s.complaints} (+${n})`);
    } else if (Number(s.complaints || 0) > 0) {
        add(Number(s.complaints) * 2,
            `${s.complaints} quality complaint(s) (+${s.complaints * 2})`);
    }

    if (Number(s.delivery ?? 80) < 75) {
        const n = Math.min(20, Math.round((75 - s.delivery) * 0.8) + 5);
        add(n, `Delivery performance is below 75% (+${n})`);
    } else if (Number(s.delivery) >= 95) {
        reasons.push('Strong delivery performance reduces overall risk');
    }

    if (Number(s.quality ?? 80) < 75) {
        add(
            Math.min(15, Math.round((75 - s.quality) * 0.5) + 4),
            'Quality rating is below 75%'
        );
    }

    if (s.financialStability === 'Weak')
        add(15, 'Weak financial stability (+15)');
    else if (s.financialStability === 'Strong')
        score -= 8;

    if (s.complianceStatus === 'Non-Compliant')
        add(20, 'Non-compliant status (+20)');
    else if (s.complianceStatus === 'Partially Compliant')
        add(8, 'Partial compliance (+8)');

    if (
        Object.values(s.documents || {}).every(v => v === 'Verified') &&
        s.delivery >= 90 &&
        s.quality >= 90 &&
        s.financialStability === 'Strong' &&
        s.complianceStatus === 'Compliant'
    ) {
        score -= 10;
        reasons.push('Complete verified documentation and strong performance reduce risk (-10)');
    }

    score = Math.max(0, Math.min(100, Math.round(score)));

    if (s.documents?.certification !== 'Verified') {
        reasons.unshift('HIGH-RISK FLAG: mandatory certification is not verified');
    }

    return {
        riskScore: score,
        riskLevel: score >= 70 ? 'High Risk' : score >= 40 ? 'Medium Risk' : 'Low Risk',
        riskReasons: reasons
    };
}


// ================= AUTHENTICATION =================

const token = (u) => jwt.sign({
    id: u._id,
    email: u.email,
    role: u.role,
    name: u.name
}, process.env.JWT_SECRET || 'replace-this-development-secret', {
    expiresIn: '8h'
});

function auth(req, res, next) {
    const t = (req.headers.authorization || '').replace(/^Bearer\s+/, '');

    try {
        req.user = jwt.verify(
            t,
            process.env.JWT_SECRET || 'replace-this-development-secret'
        );
        next();
    } catch {
        return res.status(401).json({
            message: 'Authentication required'
        });
    }
}

const admin = (req, res, next) =>
    req.user.role === 'admin'
        ? next()
        : res.status(403).json({
            message: 'Administrator access required'
        });

async function audit(req, action, supplier = '', details = '') {
    await Audit.create({
        actor: req.user?.email || 'system',
        role: req.user?.role || 'system',
        action,
        supplier,
        details
    });
}


// ================= HEALTH CHECK =================

app.get('/api/health', (_req, res) => {
    res.json({
        success: true,
        message: 'VendorGuard API is running',
        database: mongoose.connection.readyState === 1
            ? 'connected'
            : 'disconnected'
    });
});


// ==================================================
// PUBLIC USER REGISTRATION
// ==================================================

app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name?.trim() || !email?.trim() || !password || password.length < 8) {
            return res.status(400).json({
                message: 'Enter name, email and password (minimum 8 characters)'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existing = await User.findOne({
            email: normalizedEmail
        });

        if (existing) {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: await bcrypt.hash(password, 12),
            role: 'manager',
            accountStatus: 'pending'
        });

        res.status(201).json({
            message: 'Registration successful. Wait for Admin approval.'
        });

    } catch (e) {
        res.status(400).json({
            message: e.code === 11000
                ? 'Email already registered'
                : e.message
        });
    }
});


// ==================================================
// USER LOGIN
// ==================================================

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const u = await User.findOne({
            email: String(email || '').trim().toLowerCase()
        });

        if (!u || !await bcrypt.compare(password || '', u.password)) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        if (u.accountStatus === 'pending') {
            return res.status(403).json({
                message: 'Your account is waiting for Admin approval.'
            });
        }

        if (u.accountStatus === 'rejected') {
            return res.status(403).json({
                message: 'Your registration was rejected.'
            });
        }

        res.json({
            token: token(u),
            user: {
                name: u.name,
                email: u.email,
                role: u.role
            }
        });

    } catch (e) {
        res.status(500).json({
            message: e.message
        });
    }
});


// ==================================================
// ADMIN: CREATE USERS
// ==================================================

app.post('/api/auth/users', auth, admin, async (req, res) => {
    try {
        const { name, email, password, role } = req.body;

        if (!name || !email || !password ||
            !['admin', 'manager'].includes(role)) {
            return res.status(400).json({
                message: 'Name, email, password and valid role are required'
            });
        }

        const u = await User.create({
            name,
            email: email.trim().toLowerCase(),
            password: await bcrypt.hash(password, 12),
            role,
            accountStatus: 'approved',
            approvedAt: new Date(),
            approvedBy: req.user.email
        });

        await audit(req, 'User created', email, role);

        res.status(201).json({
            id: u._id,
            name: u.name,
            email: u.email,
            role: u.role
        });

    } catch (e) {
        res.status(400).json({
            message: e.code === 11000 ? 'Email already exists' : e.message
        });
    }
});


// ==================================================
// ADMIN: VIEW ALL USERS
// ==================================================

app.get('/api/auth/users', auth, admin, async (_req, res) => {
    res.json(
        await User.find().select('name email role accountStatus createdAt')
    );
});


// ==================================================
// ADMIN: VIEW PENDING REGISTRATIONS
// ==================================================

app.get('/api/auth/registrations/pending', auth, admin, async (_req, res) => {
    try {
        const users = await User.find({
            accountStatus: 'pending'
        })
            .select('name email role accountStatus createdAt')
            .sort({ createdAt: 1 });

        res.json(users);

    } catch (e) {
        res.status(500).json({
            message: e.message
        });
    }
});


// ==================================================
// ADMIN: APPROVE OR REJECT REGISTRATIONS
// ==================================================

app.patch('/api/auth/users/:id/approval', auth, admin, async (req, res) => {
    try {
        const { decision } = req.body;

        if (!['approved', 'rejected'].includes(decision)) {
            return res.status(400).json({
                message: 'Decision must be approved or rejected'
            });
        }

        const u = await User.findById(req.params.id);

        if (!u) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        if (u.role === 'admin') {
            return res.status(400).json({
                message: 'Administrator accounts cannot be changed here'
            });
        }

        if (u.accountStatus !== 'pending') {
            return res.status(400).json({
                message: 'This registration has already been processed'
            });
        }

        u.accountStatus = decision;

        if (decision === 'approved') {
            u.approvedAt = new Date();
            u.approvedBy = req.user.email;
        } else {
            u.approvedAt = undefined;
            u.approvedBy = undefined;
        }

        await u.save();

        await audit(
            req,
            `Registration ${decision}`,
            u.email,
            `User: ${u.name}`
        );

        res.json({
            message: `Registration ${decision} successfully`,
            user: {
                id: u._id,
                name: u.name,
                email: u.email,
                accountStatus: u.accountStatus
            }
        });

    } catch (e) {
        res.status(400).json({
            message: e.message
        });
    }
});


// ==================================================
// SUPPLIER ROUTES
// ==================================================

app.get('/api/suppliers', auth, async (req, res) => {
    const q = {};

    if (req.query.category) q.category = req.query.category;
    if (req.query.status) q.status = req.query.status;

    const list = await Supplier.find(q).sort({ createdAt: -1 });

    res.json(list);
});

app.post('/api/suppliers', auth, async (req, res) => {
    try {
        const data = {
            ...req.body,
            supplierCode: `VG-${Date.now().toString().slice(-8)}`,
            createdBy: req.user.email
        };

        const risk = assess(data);

        const s = await Supplier.create({
            ...data,
            ...risk
        });

        await audit(req, 'Supplier registered', s.name);

        res.status(201).json(s);

    } catch (e) {
        res.status(400).json({
            message: e.message
        });
    }
});

app.get('/api/suppliers/:id', auth, async (req, res) => {
    const s = await Supplier.findById(req.params.id);

    if (!s) {
        return res.status(404).json({
            message: 'Supplier not found'
        });
    }

    res.json(s);
});

app.put('/api/suppliers/:id', auth, async (req, res) => {
    try {
        const data = { ...req.body };
        const risk = assess(data);

        const s = await Supplier.findByIdAndUpdate(
            req.params.id,
            { ...data, ...risk },
            { new: true, runValidators: true }
        );

        if (!s) {
            return res.status(404).json({
                message: 'Supplier not found'
            });
        }

        await audit(
            req,
            'Supplier assessment updated',
            s.name,
            `${s.riskLevel}: ${s.riskScore}`
        );

        res.json(s);

    } catch (e) {
        res.status(400).json({
            message: e.message
        });
    }
});

app.post('/api/suppliers/:id/decision', auth, async (req, res) => {
    if (req.user.role !== 'manager' && req.user.role !== 'admin') {
        return res.status(403).json({
            message: 'Manager access required'
        });
    }

    const { status, note = '' } = req.body;

    if (!['Approved', 'Rejected', 'Additional Documents Required', 'Under Review'].includes(status)) {
        return res.status(400).json({
            message: 'Invalid decision'
        });
    }

    const s = await Supplier.findByIdAndUpdate(
        req.params.id,
        { status },
        { new: true }
    );

    if (!s) {
        return res.status(404).json({
            message: 'Supplier not found'
        });
    }

    await audit(req, `Approval decision: ${status}`, s.name, note);

    res.json(s);
});


// ==================================================
// DOCUMENT ROUTES
// ==================================================

const storage = multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => cb(
        null,
        `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname)}`
    )
});

const uploader = multer({
    storage,
    limits: {
        fileSize: 10 * 1024 * 1024
    },
    fileFilter: (_req, file, cb) => cb(
        null,
        /pdf|image|msword|officedocument|text/i.test(file.mimetype)
    )
});

app.get('/api/documents', auth, async (req, res) => {
    res.json(
        await Document.find(
            req.query.supplierId
                ? { supplierId: req.query.supplierId }
                : {}
        ).sort({ createdAt: -1 })
    );
});

app.post('/api/documents', auth, uploader.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                message: 'Select a supported file'
            });
        }

        const d = await Document.create({
            supplierId: req.body.supplierId || undefined,
            supplierName: req.body.supplierName,
            kind: req.body.kind,
            originalName: req.file.originalname,
            storedName: req.file.filename,
            mimeType: req.file.mimetype,
            size: req.file.size,
            uploadedBy: req.user.email
        });

        if (req.body.supplierId &&
            ['gst', 'licence', 'certification'].includes(req.body.kind)) {

            const s = await Supplier.findById(req.body.supplierId);

            if (s) {
                s.documents[req.body.kind] = 'Submitted';

                const r = assess(s);
                Object.assign(s, r);

                await s.save();
            }
        }

        await audit(
            req,
            'Document uploaded',
            req.body.supplierName || 'Supplier',
            req.body.kind
        );

        res.status(201).json(d);

    } catch (e) {
        res.status(400).json({
            message: e.message
        });
    }
});

app.patch('/api/documents/:id/status', auth, admin, async (req, res) => {
    const { status } = req.body;

    if (!['Pending', 'Verified', 'Rejected'].includes(status)) {
        return res.status(400).json({
            message: 'Invalid document status'
        });
    }

    const d = await Document.findByIdAndUpdate(
        req.params.id,
        { status },
        { new: true }
    );

    if (!d) {
        return res.status(404).json({
            message: 'Document not found'
        });
    }

    if (d.supplierId) {
        const s = await Supplier.findById(d.supplierId);

        if (s && ['gst', 'licence', 'certification'].includes(d.kind)) {
            s.documents[d.kind] = status;

            Object.assign(s, assess(s));

            await s.save();
        }
    }

    await audit(
        req,
        `Document ${status.toLowerCase()}`,
        d.supplierName,
        d.kind
    );

    res.json(d);
});


// ==================================================
// AUDIT AND DASHBOARD
// ==================================================

app.get('/api/audit', auth, async (_req, res) => {
    res.json(
        await Audit.find().sort({ createdAt: -1 }).limit(300)
    );
});

app.get('/api/dashboard', auth, async (_req, res) => {
    const all = await Supplier.find();

    res.json({
        total: all.length,
        approved: all.filter(s => s.status === 'Approved').length,
        pending: all.filter(s =>
            ['Pending', 'Under Review', 'Additional Documents Required'].includes(s.status)
        ).length,
        highRisk: all.filter(s => s.riskLevel === 'High Risk').length
    });
});


// ==================================================
// ERROR HANDLER
// ==================================================

app.use((err, _req, res, _next) => {
    res.status(400).json({
        message: err.message || 'Request failed'
    });
});


// ==================================================
// SERVER AND DATABASE CONNECTION
// ==================================================

const port = process.env.PORT || 5000;

if (process.env.MONGODB_URI) {

    mongoose.connect(process.env.MONGODB_URI)
        .then(async () => {

            console.log('MongoDB connected');

            // CREATE ADMIN ACCOUNT

            if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {

                const email = process.env.ADMIN_EMAIL.trim().toLowerCase();

                const existingAdmin = await User.findOne({ email });

                if (!existingAdmin) {
                    await User.create({
                        name: 'System Administrator',
                        email,
                        password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12),
                        role: 'admin',
                        accountStatus: 'approved',
                        approvedAt: new Date(),
                        approvedBy: 'system'
                    });

                    console.log('Admin account created');
                }
            }

            // SAMPLE SUPPLIERS

            if (await Supplier.countDocuments() === 0) {

                const samples = [
                    {
                        supplierCode: 'SUP-001',
                        name: 'Apex Motion Systems',
                        contactPerson: 'Amit Shah',
                        email: 'amit@apex.example',
                        phone: '9876543210',
                        registrationNumber: 'GST-27ABCDE1234F1Z5',
                        category: 'Electronic Components',
                        location: 'Pune, India',
                        delivery: 97,
                        quality: 96,
                        complaints: 1,
                        financialStability: 'Strong',
                        complianceStatus: 'Compliant',
                        documents: {
                            gst: 'Verified',
                            licence: 'Verified',
                            certification: 'Verified'
                        },
                        status: 'Approved'
                    },
                    {
                        supplierCode: 'SUP-002',
                        name: 'Nordic Alloy Works',
                        contactPerson: 'Priya Nair',
                        email: 'priya@nordic.example',
                        phone: '9876543211',
                        registrationNumber: 'REG-NA-2201',
                        category: 'Raw Materials',
                        location: 'Chennai, India',
                        delivery: 64,
                        quality: 71,
                        complaints: 8,
                        financialStability: 'Weak',
                        complianceStatus: 'Non-Compliant',
                        documents: {
                            gst: 'Pending',
                            licence: 'Pending',
                            certification: 'Pending'
                        },
                        status: 'Under Review'
                    },
                    {
                        supplierCode: 'SUP-003',
                        name: 'Vertex Precision Ltd.',
                        contactPerson: 'Rahul Rao',
                        email: 'rahul@vertex.example',
                        phone: '9876543212',
                        registrationNumber: 'REG-VP-3302',
                        category: 'Spare Parts',
                        location: 'Bengaluru, India',
                        delivery: 84,
                        quality: 88,
                        complaints: 3,
                        financialStability: 'Moderate',
                        complianceStatus: 'Partially Compliant',
                        documents: {
                            gst: 'Verified',
                            licence: 'Verified',
                            certification: 'Pending'
                        },
                        status: 'Pending'
                    }
                ];

                for (const item of samples) {
                    await Supplier.create({
                        ...item,
                        ...assess(item),
                        createdBy: 'system-demo'
                    });
                }

                console.log('Illustrative sample suppliers inserted');
            }

        })
        .catch(e => console.error(
            'MongoDB connection failed:',
            e.message
        ));

} else {
    console.warn('MONGODB_URI not set; database routes require MongoDB.');
}

app.listen(port, () => {
    console.log(`VendorGuard API running on port ${port}`);
});