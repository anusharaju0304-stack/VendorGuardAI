# VendorGuard AI — Supplier Due Diligence & Risk Assessment

A full-stack supplier onboarding and due-diligence application aligned to the supplied problem statement. The frontend uses React + Vite; the backend uses Node.js, Express and MongoDB.

## Implemented capabilities

- Separate authenticated Admin and Procurement Manager roles (JWT sessions; passwords hashed with bcrypt).
- Supplier registration captures company name, contact person, email, phone, registration number, business category, location and address.
- Supplier assessment captures delivery performance, quality rating, complaint count, financial stability and compliance status.
- Explainable weighted risk engine recalculates a 0–100 score and Low (0–39), Medium (40–69) or High (70–100) classification. Missing mandatory certification adds a high-risk flag; missing GST/licence, complaints, weak delivery, poor quality, weak financial stability and non-compliance increase risk; strong verified performance reduces risk.
- Supplier profile view/edit, search, category/risk/status filters and supplier comparison.
- Approval decisions: approve, reject, request review or request additional documents.
- Document uploads stored in `backend/uploads`, linked to a supplier, with Pending/Verified/Rejected review. Only administrators can mark verification status. Upload does not independently authenticate a certificate with a government registry.
- Dashboard counts, risk intelligence, rule-based early warnings, category heatmap, printable PDF report, audit trail and deterministic supplier decision assistant.
- MongoDB persistence for users, suppliers, uploaded-document metadata and audit events.

## Requirements

- Node.js 18+ (20 LTS recommended)
- MongoDB Atlas or local MongoDB

## Setup

### 1. Backend

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and set:

```env
PORT=5000
MONGODB_URI=mongodb+srv://USER:PASSWORD@CLUSTER/DATABASE
JWT_SECRET=use-a-long-random-secret-value
CLIENT_URL=http://localhost:5173
ADMIN_EMAIL=admin@yourcompany.com
ADMIN_PASSWORD=choose-a-strong-password
```

Start the backend:

```bash
npm run dev
```

The first Admin account is created automatically after MongoDB connects. Keep `.env` private and never commit it.

### 2. Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Sign in with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` configured above.

Optional: create `frontend/.env` with `VITE_API_URL=http://localhost:5000/api` if the backend is hosted elsewhere.

## Create Procurement Manager accounts

Authenticate as Admin, then send a POST request to `/api/auth/users` with the Admin bearer token and JSON body:

```json
{"name":"Procurement Manager","email":"manager@yourcompany.com","password":"use-a-strong-password","role":"manager"}
```

The manager can then sign in through the same login screen.

## API overview

- `POST /api/auth/login`
- `POST /api/auth/users` (Admin only)
- `GET /api/auth/users` (Admin only)
- `GET/POST /api/suppliers`
- `GET/PUT /api/suppliers/:id`
- `POST /api/suppliers/:id/decision`
- `GET/POST /api/documents`
- `PATCH /api/documents/:id/status` (Admin only)
- `GET /api/dashboard`
- `GET /api/audit`
- `GET /api/health`

All routes except login and health require a JWT bearer token.

## Risk scoring policy

The current rule weights are transparent implementation defaults for the prototype, not an industry-certified or statistically validated model. Confirm thresholds and weights with procurement/compliance stakeholders and validate against historical supplier outcomes before operational use. Initial sample records shown in the frontend are illustrative only; real records are stored in MongoDB after registration.

## Security and deployment notes

- Change the JWT secret and initial Admin password before deployment.
- Use HTTPS, restrict `CLIENT_URL`, configure secure MongoDB network access, back up the database and protect uploaded files in production.
- The sample upload endpoint allows common document MIME types up to 10 MB; production deployments should add malware scanning, stricter file-content validation and private object storage.
- Document verification is a human review state; the application does not query GST, MCA or certification authority registries.
- The AI assistant is deterministic and data-grounded, not a hosted LLM. Early warnings are threshold-based, not predictive forecasts.
