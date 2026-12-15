import React,{useEffect,useMemo,useState} from 'react';
import {Activity,AlertTriangle,Building2,CheckCircle2,Clock3,FileText,LayoutDashboard,LogOut,Plus,Search,Shield,ShieldAlert,Users,Upload,ClipboardCheck,History,Settings,Download,Eye,Edit3,X,Filter,GitCompare,Bot,Map, Bell} from 'lucide-react';
const API=import.meta.env.VITE_API_URL||'http://localhost:5000/api';
const seed=[{_id:'demo1',supplierCode:'SUP-001',name:'Apex Motion Systems',contactPerson:'Amit Shah',email:'amit@apex.example',phone:'9876543210',registrationNumber:'GST-27ABCDE1234F1Z5',category:'Electronic Components',location:'Pune, India',delivery:97,quality:96,complaints:1,financialStability:'Strong',complianceStatus:'Compliant',documents:{gst:'Verified',licence:'Verified',certification:'Verified'},status:'Approved'},{_id:'demo2',supplierCode:'SUP-002',name:'Nordic Alloy Works',contactPerson:'Priya Nair',email:'priya@nordic.example',phone:'9876543211',registrationNumber:'REG-NA-2201',category:'Raw Materials',location:'Chennai, India',delivery:64,quality:71,complaints:8,financialStability:'Weak',complianceStatus:'Non-Compliant',documents:{gst:'Pending',licence:'Pending',certification:'Pending'},status:'Under Review'},{_id:'demo3',supplierCode:'SUP-003',name:'Vertex Precision Ltd.',contactPerson:'Rahul Rao',email:'rahul@vertex.example',phone:'9876543212',registrationNumber:'REG-VP-3302',category:'Spare Parts',location:'Bengaluru, India',delivery:84,quality:88,complaints:3,financialStability:'Moderate',complianceStatus:'Partially Compliant',documents:{gst:'Verified',licence:'Verified',certification:'Pending'},status:'Pending'}];
function scoreSupplier(s){let n=0,r=[];const add=(v,t)=>{n+=v;r.push(`${t} (+${v})`)};if(s.documents?.certification!=='Verified'){add(35,'Mandatory certification not verified');r.unshift('HIGH-RISK FLAG: mandatory certification is not verified')}if(s.documents?.gst!=='Verified')add(10,'GST registration not verified');if(s.documents?.licence!=='Verified')add(10,'Business licence not verified');const c=Number(s.complaints||0);if(c>=5)add(Math.min(20,10+Math.floor((c-5)/2)*5),`${c} repeated quality complaints`);else if(c>0)add(c*2,`${c} quality complaint(s)`);const d=Number(s.delivery??80);if(d<75)add(Math.min(20,Math.round((75-d)*.8)+5),`Poor delivery performance (${d}%)`);else if(d>=95)r.push('Strong delivery performance');const q=Number(s.quality??80);if(q<75)add(Math.min(15,Math.round((75-q)*.5)+4),`Quality rating below 75% (${q}%)`);if(s.financialStability==='Weak')add(15,'Weak financial stability');if(s.financialStability==='Strong'){n-=8;r.push('Strong financial stability (-8)')}if(s.complianceStatus==='Non-Compliant')add(20,'Non-compliant status');if(s.complianceStatus==='Partially Compliant')add(8,'Partial compliance');if(Object.values(s.documents||{}).every(x=>x==='Verified')&&d>=90&&q>=90&&s.financialStability==='Strong'&&s.complianceStatus==='Compliant'){n-=10;r.push('Complete documents and strong performance (-10)')}n=Math.max(0,Math.min(100,Math.round(n)));return {riskScore:n,riskLevel:n>=70?'High Risk':n>=40?'Medium Risk':'Low Risk',riskReasons:r.length?r:['No significant risk indicators recorded']}}
const risk=s=>{const v=scoreSupplier(s).riskScore;return v>=70?'High Risk':v>=40?'Medium Risk':'Low Risk'};const color=l=>l==='High Risk'?'red':l==='Medium Risk'?'amber':'green';
const blank={name:'',contactPerson:'',email:'',phone:'',registrationNumber:'',category:'Electronic Components',location:'',address:'',delivery:80,quality:80,complaints:0,financialStability:'Moderate',complianceStatus:'Partially Compliant',documents:{gst:'Pending',licence:'Pending',certification:'Pending'},status:'Pending'};
export default function App(){const [user,setUser]=useState(()=>JSON.parse(localStorage.getItem('vg_user')||'null'));const [token,setToken]=useState(()=>localStorage.getItem('vg_token')||'');const [login,setLogin]=useState({email:'',password:''});
const [showRegister,setShowRegister]=useState(false);

const [registerForm,setRegisterForm]=useState({
  name:'',
  email:'',
  password:''
});
const [suppliers,setSuppliers]=useState(seed);const [docs,setDocs]=useState([]);const [audit,setAudit]=useState([]);const [page,setPage]=useState('Overview');const [search,setSearch]=useState('');const [cat,setCat]=useState('All');const [level,setLevel]=useState('All');const [status,setStatus]=useState('All');const [editing,setEditing]=useState(null);const [form,setForm]=useState(blank);const [selected,setSelected]=useState(null);const [toast,setToast]=useState('');const [busy,setBusy]=useState(false);const [docForm,setDocForm]=useState({supplierId:'',kind:'gst',file:null});const [newAccount,setNewAccount]=useState({name:'',email:'',password:'',role:'manager'});const [pendingUsers,setPendingUsers]=useState([]);useEffect(() => {
  if (token && user?.role === 'admin' && page === 'Settings') {
    loadPendingUsers();
  }
}, [token, page, user]);const [question,setQuestion]=useState('');const [answer,setAnswer]=useState('Ask about supplier risk, missing documents or approval recommendations.');
const notify=m=>{setToast(m);setTimeout(()=>setToast(''),3000)};const call=async(path,opts={})=>{const res=await fetch(`${API}${path}`,{...opts,headers:{...(opts.body instanceof FormData?{}:{'Content-Type':'application/json'}),...(token?{Authorization:`Bearer ${token}`}:{}) ,...(opts.headers||{})}});const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.message||'Request failed');return data};
const refresh=async()=>{try{const [ss,dd,aa]=await Promise.all([call('/suppliers'),call('/documents'),call('/audit')]);setSuppliers(ss);setDocs(dd);setAudit(aa)}catch(e){if(token)notify(`API unavailable: ${e.message}`)}};
useEffect(()=>{if(token)refresh()},[token]);
const stats={total:suppliers.length,approved:suppliers.filter(s=>s.status==='Approved').length,pending:suppliers.filter(s=>['Pending','Under Review','Additional Documents Required'].includes(s.status)).length,high:suppliers.filter(s=>risk(s)==='High Risk').length};
const filtered=useMemo(()=>suppliers.filter(s=>(!search||`${s.name} ${s.category} ${s.location} ${s.registrationNumber}`.toLowerCase().includes(search.toLowerCase()))&&(cat==='All'||s.category===cat)&&(level==='All'||risk(s)===level)&&(status==='All'||s.status===status)),[suppliers,search,cat,level,status]);
const loginSubmit=async e=>{e.preventDefault();setBusy(true);try{const d=await fetch(`${API}/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(login)}).then(async r=>{const j=await r.json();if(!r.ok)throw Error(j.message);return j});localStorage.setItem('vg_token',d.token);localStorage.setItem('vg_user',JSON.stringify(d.user));setToken(d.token);setUser(d.user);notify('Welcome to VendorGuard AI')}catch(e){notify(`${e.message}. Configure backend and MongoDB first.`)}finally{setBusy(false)}};
const registerSubmit = async e => {
  e.preventDefault();
  setBusy(true);

  try {
    const res = await fetch(`${API}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(registerForm)
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'Registration failed');
    }

    notify('Registration successful! Wait for Admin approval.');

    setRegisterForm({
      name: '',
      email: '',
      password: ''
    });

    setShowRegister(false);
  } catch (e) {
    notify(e.message);
  } finally {
    setBusy(false);
  }
};
const logout=()=>{localStorage.removeItem('vg_token');localStorage.removeItem('vg_user');setToken('');setUser(null)};
const openNew=()=>{setEditing(null);setForm(blank);setPage('Suppliers');setSelected(null);setShowForm(true)};
const [showForm,setShowForm]=useState(false);
const saveSupplier=async e=>{e.preventDefault();setBusy(true);try{const d=await call(editing?`/suppliers/${editing._id}`:'/suppliers',{method:editing?'PUT':'POST',body:JSON.stringify(form)});setSuppliers(prev=>editing?prev.map(x=>x._id===d._id?d:x):[d,...prev]);setShowForm(false);notify('Supplier saved and risk score recalculated');if(token)refresh()}catch(e){notify(e.message)}finally{setBusy(false)}};
const decision=async(s,status)=>{try{const d=await call(`/suppliers/${s._id}/decision`,{method:'POST',body:JSON.stringify({status})});setSuppliers(p=>p.map(x=>x._id===d._id?d:x));setSelected(null);notify(`Supplier status updated: ${status}`);refresh()}catch(e){notify(e.message)}};
const uploadDoc=async e=>{e.preventDefault();if(!docForm.file)return notify('Choose a file first');const s=suppliers.find(x=>x._id===docForm.supplierId);const fd=new FormData();fd.append('file',docForm.file);fd.append('supplierId',docForm.supplierId);fd.append('supplierName',s?.name||'');fd.append('kind',docForm.kind);try{const d=await call('/documents',{method:'POST',body:fd});setDocs(p=>[d,...p]);notify('Document uploaded; administrator verification is pending');refresh()}catch(e){notify(e.message)}};
const docStatus=async(d,status)=>{try{await call(`/documents/${d._id}/status`,{method:'PATCH',body:JSON.stringify({status})});refresh();notify(`Document marked ${status}`)}catch(e){notify(e.message)}};
const createAccount=async e=>{e.preventDefault();try{await call('/auth/users',{method:'POST',body:JSON.stringify(newAccount)});setNewAccount({name:'',email:'',password:'',role:'manager'});notify('User account created successfully')}catch(e){notify(e.message)}};
const loadPendingUsers = async () => {
  try {
    const data = await call('/auth/registrations/pending');
    setPendingUsers(data);
  } catch (e) {
    notify(e.message);
  }
};

const handleUserApproval = async (id, decision) => {
  try {
    await call(`/auth/users/${id}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ decision })
    });

    notify(`Account ${decision} successfully`);
    loadPendingUsers();
  } catch (e) {
    notify(e.message);
  }
};
const ask=()=>{const q=question.toLowerCase();let a;if(q.includes('recommend')||q.includes('best')){const best=[...suppliers].filter(s=>s.status!=='Rejected').sort((x,y)=>scoreSupplier(x).riskScore-scoreSupplier(y).riskScore)[0];a=best?`Lowest assessed risk among non-rejected suppliers: ${best.name} (${scoreSupplier(best).riskScore}/100, ${risk(best)}). Verify original documents and complete procurement checks before approval.`:'No eligible supplier records.'}else if(q.includes('high')||q.includes('risk')){const list=suppliers.filter(s=>risk(s)==='High Risk');a=`${list.length} supplier(s) currently have high risk: ${list.map(s=>`${s.name} (${scoreSupplier(s).riskScore})`).join(', ')||'none'}.`; }else if(q.includes('missing')||q.includes('document')){a=suppliers.filter(s=>Object.values(s.documents||{}).some(v=>v!=='Verified')).map(s=>`${s.name}: ${Object.entries(s.documents||{}).filter(([,v])=>v!=='Verified').map(([k,v])=>`${k} ${v}`).join(', ')}`).join('\n')||'All supplier document fields are verified.'}else{a=`Portfolio: ${stats.total} suppliers; ${stats.approved} approved; ${stats.pending} awaiting decision; ${stats.high} high-risk. Scores are explainable rule-based assessments, not machine-learning predictions.`}setAnswer(a)};
if(!user)return (
  <div className="login-screen">
    <form
      className="login-card"
      onSubmit={showRegister ? registerSubmit : loginSubmit}
    >
      <div className="brand-mark"><Shield/></div>

      <p className="eyebrow">SUPPLIER INTELLIGENCE PLATFORM</p>

      <h1>VENDORGUARD <span>AI</span></h1>

      {showRegister ? (
        <>
          <p>Create your procurement account.</p>

          <label>Full name</label>
          <input
            required
            value={registerForm.name}
            onChange={e=>setRegisterForm({...registerForm,name:e.target.value})}
            placeholder="Enter your full name"
          />

          <label>Email address</label>
          <input
            type="email"
            required
            value={registerForm.email}
            onChange={e=>setRegisterForm({...registerForm,email:e.target.value})}
            placeholder="Enter your email"
          />

          <label>Password</label>
          <input
            type="password"
            required
            minLength="8"
            value={registerForm.password}
            onChange={e=>setRegisterForm({...registerForm,password:e.target.value})}
            placeholder="Minimum 8 characters"
          />

          <button className="btn primary full" disabled={busy}>
            {busy?'Creating account…':'Create Account'}
          </button>

          <p className="feature-muted">
            Your account will be activated after Admin approval.
          </p>

          <button
            type="button"
            className="btn secondary full"
            onClick={()=>setShowRegister(false)}
          >
            Back to Login
          </button>
        </>
      ) : (
        <>
          <p>Sign in to your procurement workspace.</p>

          <label>Email address</label>
          <input
            type="email"
            required
            value={login.email}
            onChange={e=>setLogin({...login,email:e.target.value})}
            placeholder="admin@company.com"
          />

          <label>Password</label>
          <input
            type="password"
            required
            value={login.password}
            onChange={e=>setLogin({...login,password:e.target.value})}
            placeholder="Enter password"
          />

          <button className="btn primary full" disabled={busy}>
            {busy?'Signing in…':'Secure sign in'}
          </button>

          <button
            type="button"
            className="btn secondary full"
            onClick={()=>setShowRegister(true)}
          >
            Create Account
          </button>

          <small>
            Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env for the first admin account.
          </small>
        </>
      )}
    </form>

    {toast&&<div className="toast">{toast}</div>}
  </div>
);
const nav=[['Overview',LayoutDashboard],['Suppliers',Building2],['Risk Intelligence',ShieldAlert],['Approvals',ClipboardCheck],['Document Center',Upload],['Reports',FileText],['AI Assistant',Bot],['Compare Suppliers',GitCompare],['Risk Heatmap',Map],['Early Warnings',AlertTriangle],['Audit Trail',History],['Settings',Settings]];
return <div className="app-shell"><aside className="sidebar"><div className="brand"><div className="brand-mark"><Shield/></div><div><b>VENDORGUARD<span>AI</span></b><small>SUPPLIER INTELLIGENCE</small></div></div><div className="workspace"><div className="workspace-icon">A</div><div><b>AutoNova Group</b><small>{user.role==='admin'?'Administrator':'Procurement Manager'}</small></div></div><div className="nav-label">WORKSPACE</div>{nav.map(([n,I])=><button key={n} className={`nav-item ${page===n?'active':''}`} onClick={()=>setPage(n)}><I size={17}/>{n}{n==='Approvals'&&<i>{stats.pending}</i>}</button>)}<div className="sidebar-bottom"><div className="profile"><div className="avatar">{user.role==='admin'?'AD':'PM'}</div><div><b>{user.name}</b><small>{user.email}</small></div><button className="icon-btn" onClick={logout}><LogOut size={16}/></button></div></div></aside>
<main className="main"><header className="topbar"><div className="crumb">Workspace <span>/</span> <b>{page}</b></div><div className="top-actions"><span className="status-pill"><i/> API SESSION</span><button className="icon-btn" onClick={()=>refresh()}><Bell size={18}/></button></div></header><div className="content"><div className="page-heading"><div><div className="eyebrow"><Activity size={13}/> PROCUREMENT INTELLIGENCE</div><h1>{page==='Overview'?'Supplier intelligence, at a glance.':page}</h1><p>Assess supplier reliability, verify documents and make explainable procurement decisions.</p></div><div className="heading-actions"><button className="btn secondary" onClick={()=>{setPage('Reports');setTimeout(()=>window.print(),100)}}><Download size={15}/> Export</button><button className="btn primary" onClick={openNew}><Plus size={16}/> Add supplier</button></div></div>
{page==='Overview'&&<><div className="stats-grid"><Stat icon={Building2} label="Total suppliers" value={stats.total}/><Stat icon={CheckCircle2} label="Approved suppliers" value={stats.approved}/><Stat icon={Clock3} label="Pending review" value={stats.pending}/><Stat icon={AlertTriangle} label="High-risk suppliers" value={stats.high}/></div><div className="panel feature-panel"><h2>Priority supplier alerts</h2><p className="feature-muted">Automatically calculated from assessment and document fields.</p>{suppliers.filter(s=>risk(s)==='High Risk'||s.delivery<75||s.complaints>=5).slice(0,8).map(s=><div className="warning-row" key={s._id}><span className={`risk-pill ${color(risk(s))}`}>{risk(s)}</span><div><b>{s.name}</b><p>{scoreSupplier(s).riskReasons.slice(0,3).join(' · ')}</p></div><button className="btn secondary" onClick={()=>setSelected(s)}>Review</button></div>)}</div></>}
{page==='Suppliers'&&<div className="panel feature-panel"><div className="filters"><div className="searchbox"><Search size={17}/><input placeholder="Search supplier, registration or location" value={search} onChange={e=>setSearch(e.target.value)}/></div><select value={cat} onChange={e=>setCat(e.target.value)}><option>All</option>{['Electronic Components','Raw Materials','Spare Parts','Logistics','Other'].map(x=><option>{x}</option>)}</select><select value={level} onChange={e=>setLevel(e.target.value)}><option>All</option><option>Low Risk</option><option>Medium Risk</option><option>High Risk</option></select><select value={status} onChange={e=>setStatus(e.target.value)}><option>All</option>{['Pending','Under Review','Approved','Rejected','Additional Documents Required'].map(x=><option>{x}</option>)}</select></div><div className="feature-table"><table><thead><tr><th>SUPPLIER</th><th>CATEGORY / LOCATION</th><th>RISK</th><th>STATUS</th><th>DELIVERY</th><th>ACTIONS</th></tr></thead><tbody>{filtered.map(s=><tr key={s._id}><td><b>{s.name}</b><small>{s.supplierCode||s.registrationNumber}</small></td><td>{s.category}<small>{s.location}</small></td><td><span className={`risk-pill ${color(risk(s))}`}>{scoreSupplier(s).riskScore} · {risk(s)}</span></td><td>{s.status}</td><td>{s.delivery}%</td><td><button className="btn tiny secondary" onClick={()=>setSelected(s)}><Eye size={14}/> View</button> <button className="btn tiny secondary" onClick={()=>{setEditing(s);setForm({...blank,...s,documents:{...blank.documents,...s.documents}});setShowForm(true)}}><Edit3 size={14}/> Edit</button></td></tr>)}</tbody></table>{!filtered.length&&<div className="empty">No suppliers match the selected filters.</div>}</div></div>}
{page==='Risk Intelligence'&&<div className="panel feature-panel"><h2>Explainable risk assessment engine</h2><p className="feature-muted">Rule-based weighted scoring. Missing certification triggers a high-risk flag. Scores support review; they do not replace due diligence.</p>{suppliers.map(s=><div className="risk-detail" key={s._id}><div className="warning-row"><div><b>{s.name}</b><small>{s.category} · {s.location}</small></div><span className={`risk-pill ${color(risk(s))}`}>{scoreSupplier(s).riskScore}/100 · {risk(s)}</span></div><ul>{scoreSupplier(s).riskReasons.map((r,i)=><li key={i}>{r}</li>)}</ul></div>)}</div>}
{page==='Approvals'&&<div className="panel feature-panel"><h2>Approval queue</h2><p className="feature-muted">Only authenticated managers and administrators can record decisions.</p>{suppliers.filter(s=>['Pending','Under Review','Additional Documents Required'].includes(s.status)).map(s=><div className="approval-row"><div><b>{s.name}</b><small>{risk(s)} · {scoreSupplier(s).riskScore}/100 · {s.status}</small></div><button className="btn secondary" onClick={()=>setSelected(s)}>Review decision</button></div>)}</div>}
{page==='Document Center'&&<div className="panel feature-panel"><h2>Supplier document verification</h2><form className="upload-form" onSubmit={uploadDoc}><select required value={docForm.supplierId} onChange={e=>setDocForm({...docForm,supplierId:e.target.value})}><option value="">Select supplier</option>{suppliers.map(s=><option value={s._id}>{s.name}</option>)}</select><select value={docForm.kind} onChange={e=>setDocForm({...docForm,kind:e.target.value})}><option value="gst">GST registration</option><option value="licence">Business licence</option><option value="certification">Required certification</option><option value="other">Other document</option></select><input type="file" required onChange={e=>setDocForm({...docForm,file:e.target.files[0]})}/><button className="btn primary"><Upload size={15}/> Upload document</button></form><div className="feature-table"><table><thead><tr><th>SUPPLIER</th><th>DOCUMENT</th><th>FILE</th><th>STATUS</th><th>REVIEW</th></tr></thead><tbody>{docs.map(d=><tr><td>{d.supplierName}</td><td>{d.kind}</td><td>{d.originalName}</td><td>{d.status}</td><td>{user.role==='admin'?<><button className="btn tiny secondary" onClick={()=>docStatus(d,'Verified')}>Verify</button> <button className="btn tiny secondary" onClick={()=>docStatus(d,'Rejected')}>Reject</button></>:<small>Admin review</small>}</td></tr>)}</tbody></table></div><h3>Required document checklist</h3>{suppliers.map(s=><div className="approval-row"><b>{s.name}</b><span>{Object.entries(s.documents||{}).map(([k,v])=>`${k}: ${v}`).join(' · ')}</span></div>)}</div>}
{page==='Reports'&&<div className="panel feature-panel"><h2>Supplier risk report</h2><div className="report-summary"><div><small>TOTAL</small><b>{stats.total}</b></div><div><small>APPROVED</small><b>{stats.approved}</b></div><div><small>PENDING</small><b>{stats.pending}</b></div><div><small>HIGH RISK</small><b>{stats.high}</b></div></div><div className="feature-table"><table><thead><tr><th>SUPPLIER</th><th>SCORE</th><th>RISK</th><th>STATUS</th><th>DOCUMENTS</th></tr></thead><tbody>{suppliers.map(s=><tr><td>{s.name}</td><td>{scoreSupplier(s).riskScore}</td><td>{risk(s)}</td><td>{s.status}</td><td>{Object.values(s.documents||{}).filter(x=>x==='Verified').length}/3 verified</td></tr>)}</tbody></table></div><button className="btn primary" onClick={()=>window.print()}>Print / Save as PDF</button></div>}
{page==='AI Assistant'&&<div className="panel feature-panel"><h2>Procurement decision assistant</h2><p className="feature-muted">Deterministic assistant using the live supplier records and risk rules. Not an external generative AI model.</p><div className="assistant-box"><p>{answer}</p><div className="filters"><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="e.g. Which supplier has the highest risk?"/><button className="btn primary" onClick={ask}>Ask</button></div></div></div>}
{page==='Compare Suppliers'&&<div className="panel feature-panel"><h2>Supplier comparison</h2><div className="feature-table"><table><thead><tr><th>SUPPLIER</th><th>RISK SCORE</th><th>DELIVERY</th><th>QUALITY</th><th>COMPLAINTS</th><th>FINANCIAL</th></tr></thead><tbody>{suppliers.map(s=><tr><td>{s.name}</td><td>{scoreSupplier(s).riskScore} · {risk(s)}</td><td>{s.delivery}%</td><td>{s.quality}%</td><td>{s.complaints}</td><td>{s.financialStability}</td></tr>)}</tbody></table></div></div>}
{page==='Risk Heatmap'&&<div className="panel feature-panel"><h2>Risk concentration by category</h2><div className="heatmap-grid">{[...new Set(suppliers.map(s=>s.category))].map(c=>{const a=suppliers.filter(s=>s.category===c),avg=Math.round(a.reduce((n,s)=>n+scoreSupplier(s).riskScore,0)/a.length),l=avg>=70?'High Risk':avg>=40?'Medium Risk':'Low Risk';return <div className={`heat-cell ${color(l)}`}><span>{c}</span><b>{avg}</b><small>{l} · {a.length} suppliers</small></div>})}</div></div>}
{page==='Early Warnings'&&<div className="panel feature-panel"><h2>Early warning signals</h2><p className="feature-muted">Threshold-based warnings, not predictive forecasts.</p>{suppliers.filter(s=>risk(s)==='High Risk'||s.delivery<75||s.complaints>=5||Object.values(s.documents||{}).some(v=>v!=='Verified')).map(s=><div className="warning-row"><AlertTriangle/><div><b>{s.name}</b><p>{scoreSupplier(s).riskReasons.join(' · ')}</p></div><span className={`risk-pill ${color(risk(s))}`}>{risk(s)}</span></div>)}</div>}
{page==='Audit Trail'&&<div className="panel feature-panel"><h2>Audit trail</h2>{audit.map(a=><div className="audit-row"><History/><div><b>{a.action}</b><small>{a.supplier} · {a.actor} ({a.role})</small></div><time>{new Date(a.createdAt).toLocaleString()}</time></div>)}</div>}
{page==='Settings'&&<div className="panel feature-panel"><h3>Pending Registration Requests</h3>

<button
  className="btn secondary"
  onClick={loadPendingUsers}
>
  Refresh Requests
</button>

{pendingUsers.length === 0 ? (
  <p className="feature-muted">
    No pending registration requests.
  </p>
) : (
  pendingUsers.map(u => (
    <div className="approval-row" key={u._id}>
      <div>
        <b>{u.name}</b>
        <small>{u.email}</small>
        <small>Role: Procurement Manager</small>
      </div>

      <div>
        <button
          className="btn primary"
          onClick={() => handleUserApproval(u._id, 'approved')}
        >
          Approve
        </button>

        <button
          className="btn secondary"
          onClick={() => handleUserApproval(u._id, 'rejected')}
        >
          Reject
        </button>
      </div>
    </div>
  ))
)}<h2>Workspace & access</h2><p>Signed in as <b>{user.email}</b> · Role: <b>{user.role}</b></p>{user.role==='admin'&&<><h3>Create user account</h3><form className="upload-form" onSubmit={createAccount}><input required placeholder="Full name" value={newAccount.name} onChange={e=>setNewAccount({...newAccount,name:e.target.value})}/><input required type="email" placeholder="Email" value={newAccount.email} onChange={e=>setNewAccount({...newAccount,email:e.target.value})}/><input required type="password" minLength="8" placeholder="Password (8+ characters)" value={newAccount.password} onChange={e=>setNewAccount({...newAccount,password:e.target.value})}/><select value={newAccount.role} onChange={e=>setNewAccount({...newAccount,role:e.target.value})}><option value="manager">Procurement Manager</option><option value="admin">Administrator</option></select><button className="btn primary">Create account</button></form></>}<p>Configure MongoDB and environment secrets on the backend. Keep credentials private.</p><button className="btn secondary" onClick={logout}>Sign out</button></div>}
<footer className="footer"><span>© 2026 VendorGuard AI · Supplier due diligence</span><span>Risk rules are configurable and require business validation.</span></footer></div></main>
{showForm&&<div className="modal-backdrop"><form className="modal form-modal" onSubmit={saveSupplier}><button type="button" className="modal-close" onClick={()=>setShowForm(false)}><X/></button><div className="eyebrow">SUPPLIER DUE DILIGENCE</div><h2>{editing?'Update supplier':'Register supplier'}</h2><div className="form-grid">{[['name','Supplier / company name','text'],['contactPerson','Contact person','text'],['email','Contact email','email'],['phone','Phone number','tel'],['registrationNumber','Registration number','text'],['location','Location (city, country)','text'],['address','Business address','text']].map(([k,l,t])=><label>{l}<input required={['name','contactPerson','email','phone','registrationNumber','location'].includes(k)} type={t} value={form[k]||''} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}<label>Business category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{['Electronic Components','Raw Materials','Spare Parts','Logistics','Other'].map(x=><option>{x}</option>)}</select></label>{[['delivery','Delivery performance (%)'],['quality','Quality rating (%)'],['complaints','Quality complaints']].map(([k,l])=><label>{l}<input type="number" min="0" max={k==='complaints'?1000:100} required value={form[k]} onChange={e=>setForm({...form,[k]:Number(e.target.value)})}/></label>)}<label>Financial stability<select value={form.financialStability} onChange={e=>setForm({...form,financialStability:e.target.value})}>{['Strong','Moderate','Weak'].map(x=><option>{x}</option>)}</select></label><label>Compliance status<select value={form.complianceStatus} onChange={e=>setForm({...form,complianceStatus:e.target.value})}>{['Compliant','Partially Compliant','Non-Compliant'].map(x=><option>{x}</option>)}</select></label>{[['gst','GST registration'],['licence','Business licence'],['certification','Required certification']].map(([k,l])=><label>{l}<select value={form.documents[k]} onChange={e=>setForm({...form,documents:{...form.documents,[k]:e.target.value}})}>{['Pending','Submitted','Verified','Rejected'].map(x=><option>{x}</option>)}</select></label>)}</div><div className="modal-actions"><button type="button" className="btn secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="btn primary" disabled={busy}>{busy?'Saving…':'Save & assess risk'}</button></div></form></div>}
{selected&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><div className="modal detail-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setSelected(null)}><X/></button><div className="eyebrow">SUPPLIER PROFILE · {selected.supplierCode||selected._id}</div><h2>{selected.name}</h2><p>{selected.contactPerson} · {selected.email} · {selected.phone}</p><div className="detail-score"><div><small>RISK SCORE</small><b>{scoreSupplier(selected).riskScore}<span>/100</span></b></div><span className={`risk-pill ${color(risk(selected))}`}>{risk(selected)}</span></div><div className="detail-grid"><div><small>Registration</small><b>{selected.registrationNumber}</b></div><div><small>Category</small><b>{selected.category}</b></div><div><small>Delivery</small><b>{selected.delivery}%</b></div><div><small>Quality</small><b>{selected.quality}%</b></div><div><small>Complaints</small><b>{selected.complaints}</b></div><div><small>Financial stability</small><b>{selected.financialStability}</b></div></div><div className="explanation"><b>Why this risk classification?</b><ul>{scoreSupplier(selected).riskReasons.map(x=><li>{x}</li>)}</ul></div><p>Documents: {Object.entries(selected.documents||{}).map(([k,v])=>`${k}: ${v}`).join(' · ')}</p><p>Current status: <b>{selected.status}</b></p><div className="modal-actions"><button className="btn secondary" onClick={()=>decision(selected,'Rejected')}>Reject</button><button className="btn secondary" onClick={()=>decision(selected,'Additional Documents Required')}>Request documents</button><button className="btn secondary" onClick={()=>decision(selected,'Under Review')}>Request review</button><button className="btn primary" onClick={()=>decision(selected,'Approved')}>Approve</button></div></div></div>}
{toast&&<div className="toast">{toast}</div>}</div>}
function Stat({icon:Icon,label,value}){return <div className="stat-card"><div className="stat-icon blue"><Icon size={19}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div></div>}
