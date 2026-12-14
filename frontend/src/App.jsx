import { lazy, Suspense, useEffect, useState } from "react";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import {
  Activity, ArrowRight, BarChart3, Check, ChevronRight, CircleAlert, ClipboardList,
  FilePlus2, Languages, LoaderCircle, MapPin, Menu, Search, ShieldCheck, X,
} from "lucide-react";

const API = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");
const DashboardCharts = lazy(() => import("./DashboardCharts.jsx"));
const DISTRICTS = ["Lucknow", "Kanpur", "Varanasi", "Agra", "Prayagraj", "Gorakhpur", "Meerut", "Noida"];
const DEPARTMENTS = ["Water", "Electricity", "Roads", "Sanitation", "Health", "Police"];
const copy = {
  en: {
    tagline: "Public service, accountable.", file: "File a grievance", track: "Track complaint",
    officer: "Officer panel", dashboard: "Public dashboard", fileTitle: "Your voice. A clear path to action.",
    fileIntro: "Tell us what needs attention in your community. We’ll route it to the right department and keep you updated.",
    language: "Complaint language", district: "District", chooseDistrict: "Choose your district",
    complaint: "What is happening?", placeholder: "Describe the issue, where it is happening, and how it affects your community…",
    submit: "Submit grievance", submitting: "Submitting…", privacy: "Please do not include personal or sensitive information.",
    filed: "Your grievance is on its way", tracking: "Tracking ID", department: "Department",
    urgency: "Priority", duplicate: "This may be a repeat issue. We linked it to existing complaint",
    fileAnother: "File another complaint", trackTitle: "Every update, in one place.",
    trackIntro: "Enter the tracking ID you received when filing your grievance.",
    lookup: "Tracking ID", lookupPlaceholder: "e.g. CR-A1B2C3D4E5", search: "Find complaint",
    loading: "Loading…", notFound: "We couldn’t find that complaint. Check the ID and try again.",
    filedOn: "Filed", deadline: "Target date", escalation: "Escalation level", timeline: "Complaint timeline",
    yesFixed: "Yes, it is fixed", notFixed: "No, still not fixed", verified: "Thanks for confirming.",
    verifyError: "We couldn’t save your response. Please try again.",
    officerTitle: "The work queue.", officerIntro: "Review incoming grievances, update progress, and attach proof when work is complete.",
    officerKey: "Officer passcode", enterOfficerKey: "Enter the officer passcode to open the work queue.",
    wrongOfficerKey: "The officer passcode is incorrect. Enter the correct passcode to continue.",
    filterDepartment: "All departments", filterStatus: "All statuses", refresh: "Refresh",
    complaintText: "Complaint", status: "Status", due: "Target date", action: "Update",
    saveStatus: "Save update", proof: "Add proof photo (optional)", noComplaints: "No complaints match these filters.",
    evidence: "AI evidence flag", humanReview: "Human review only — never an automatic decision.",
    dashboardTitle: "A clearer view of public service.", dashboardIntro: "Live transparency into grievance response across Uttar Pradesh.",
    overdue: "Overdue complaints", average: "Average resolution time", accepted: "Accepted resolution rate",
    complaintsDistrict: "Complaints by district", avgByDept: "Average resolution by department",
    acceptedByDept: "Citizen-accepted resolution by department", repeatAreas: "Repeat problem areas",
    repeatHint: "District/category pairs with at least 3 complaints in the last 30 days.",
    category: "Category", reports: "Reports", noData: "No data available yet.", loadError: "We couldn’t load this information.",
    retry: "Try again", status_open: "Open", status_in_progress: "In progress",
    status_pending_verification: "Awaiting verification", status_closed: "Closed", status_reopened: "Reopened",
    urgency_low: "Low", urgency_medium: "Medium", urgency_high: "High", selectStatus: "Choose status",
    complaintSent: "Complaint submitted successfully.", fileError: "We couldn’t submit your grievance. Please try again.",
    civic: "CivicRelay", openMenu: "Open navigation", responseTime: "Hours", rate: "Accepted (%)",
    noTimeline: "No timeline events have been recorded yet.", issue: "Issue", reason: "Routing reason",
    escalationTo: "Commissioner escalation at level 3", fixed: "Fixed", stillNotFixed: "Not fixed",
    all: "All", submitNew: "Submit another grievance", chooseLanguage: "Choose the language for your complaint",
  },
  hi: {
    tagline: "जनसेवा, जवाबदेही के साथ।", file: "शिकायत दर्ज करें", track: "शिकायत ट्रैक करें",
    officer: "अधिकारी पैनल", dashboard: "सार्वजनिक डैशबोर्ड", fileTitle: "आपकी बात। कार्रवाई का स्पष्ट रास्ता।",
    fileIntro: "अपने क्षेत्र की समस्या बताएं। हम इसे सही विभाग तक पहुंचाएंगे और आपको जानकारी देते रहेंगे।",
    language: "शिकायत की भाषा", district: "ज़िला", chooseDistrict: "अपना ज़िला चुनें",
    complaint: "क्या समस्या है?", placeholder: "समस्या, उसका स्थान और समुदाय पर उसका असर बताएं…",
    submit: "शिकायत भेजें", submitting: "भेज रहे हैं…", privacy: "कृपया निजी या संवेदनशील जानकारी न लिखें।",
    filed: "आपकी शिकायत भेज दी गई है", tracking: "ट्रैकिंग आईडी", department: "विभाग",
    urgency: "प्राथमिकता", duplicate: "यह दोहराई गई समस्या हो सकती है। इसे मौजूदा शिकायत से जोड़ा गया है",
    fileAnother: "एक और शिकायत दर्ज करें", trackTitle: "हर अपडेट, एक ही जगह।",
    trackIntro: "शिकायत दर्ज करते समय मिली ट्रैकिंग आईडी डालें।", lookup: "ट्रैकिंग आईडी",
    lookupPlaceholder: "जैसे CR-A1B2C3D4E5", search: "शिकायत खोजें", loading: "लोड हो रहा है…",
    notFound: "शिकायत नहीं मिली। आईडी जांचकर फिर कोशिश करें।", filedOn: "दर्ज तारीख",
    deadline: "लक्ष्य तारीख", escalation: "एस्केलेशन स्तर", timeline: "शिकायत की समयरेखा",
    yesFixed: "हाँ, समस्या ठीक हो गई", notFixed: "नहीं, अभी ठीक नहीं हुई", verified: "पुष्टि करने के लिए धन्यवाद।",
    verifyError: "आपका जवाब सेव नहीं हुआ। कृपया फिर कोशिश करें।",
    officerTitle: "कार्य सूची।", officerIntro: "शिकायतें देखें, प्रगति अपडेट करें और काम पूरा होने पर प्रमाण जोड़ें।",
    officerKey: "अधिकारी पासकोड", enterOfficerKey: "कार्य सूची खोलने के लिए अधिकारी पासकोड डालें।",
    wrongOfficerKey: "अधिकारी पासकोड गलत है। आगे बढ़ने के लिए सही पासकोड डालें।",
    filterDepartment: "सभी विभाग", filterStatus: "सभी स्थितियां", refresh: "रीफ़्रेश",
    complaintText: "शिकायत", status: "स्थिति", due: "लक्ष्य तारीख", action: "अपडेट",
    saveStatus: "अपडेट सेव करें", proof: "प्रमाण की फोटो जोड़ें (वैकल्पिक)", noComplaints: "इन फ़िल्टर में कोई शिकायत नहीं है।",
    evidence: "AI प्रमाण संकेत", humanReview: "केवल मानव समीक्षा — कोई स्वचालित निर्णय नहीं।",
    dashboardTitle: "जनसेवा की स्पष्ट तस्वीर।", dashboardIntro: "उत्तर प्रदेश में शिकायत समाधान की पारदर्शी जानकारी।",
    overdue: "समय-सीमा से बाहर", average: "औसत समाधान समय", accepted: "स्वीकृत समाधान दर",
    complaintsDistrict: "ज़िले के अनुसार शिकायतें", avgByDept: "विभाग के अनुसार औसत समाधान",
    acceptedByDept: "नागरिक द्वारा स्वीकृत समाधान", repeatAreas: "बार-बार होने वाली समस्याएं",
    repeatHint: "पिछले 30 दिनों में कम से कम 3 शिकायतों वाले ज़िला/श्रेणी जोड़े।",
    category: "श्रेणी", reports: "शिकायतें", noData: "अभी कोई डेटा उपलब्ध नहीं है।",
    loadError: "जानकारी लोड नहीं हुई।", retry: "फिर कोशिश करें", status_open: "खुली",
    status_in_progress: "प्रगति में", status_pending_verification: "पुष्टि की प्रतीक्षा",
    status_closed: "बंद", status_reopened: "फिर से खुली", urgency_low: "कम",
    urgency_medium: "मध्यम", urgency_high: "अधिक", selectStatus: "स्थिति चुनें",
    complaintSent: "शिकायत सफलतापूर्वक दर्ज हुई।", fileError: "शिकायत दर्ज नहीं हुई। कृपया फिर कोशिश करें।",
    civic: "CivicRelay", openMenu: "नेविगेशन खोलें", responseTime: "घंटे", rate: "स्वीकृत (%)",
    noTimeline: "अभी कोई समयरेखा अपडेट दर्ज नहीं है।", issue: "समस्या", reason: "रूटिंग का कारण",
    escalationTo: "स्तर 3 पर कमिश्नर तक एस्केलेशन", fixed: "ठीक हुई", stillNotFixed: "ठीक नहीं हुई",
    all: "सभी", submitNew: "एक और शिकायत भेजें", chooseLanguage: "शिकायत की भाषा चुनें",
  },
};

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, options);
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      message = body.detail || message;
    } catch { /* Response may not contain JSON. */ }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function App() {
  const [lang, setLang] = useState(localStorage.getItem("civicrelay-language") || "en");
  const [menuOpen, setMenuOpen] = useState(false);
  const t = copy[lang];
  const changeLang = (value) => {
    setLang(value);
    localStorage.setItem("civicrelay-language", value);
  };
  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to="/" aria-label={t.civic}>
          <span className="brand-mark"><Activity size={20} /></span>
          <span><strong>CivicRelay</strong><small>{t.tagline}</small></span>
        </Link>
        <button className="mobile-menu" aria-label={t.openMenu} onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav className={menuOpen ? "navigation open" : "navigation"}>
          <NavLink to="/" end onClick={() => setMenuOpen(false)}><FilePlus2 size={16} />{t.file}</NavLink>
          <NavLink to="/track" onClick={() => setMenuOpen(false)}><Search size={16} />{t.track}</NavLink>
          <NavLink to="/officer" onClick={() => setMenuOpen(false)}><ClipboardList size={16} />{t.officer}</NavLink>
          <NavLink to="/dashboard" onClick={() => setMenuOpen(false)}><BarChart3 size={16} />{t.dashboard}</NavLink>
          <div className="language-switch" aria-label={t.chooseLanguage}>
            <Languages size={16} />
            <button className={lang === "en" ? "selected" : ""} onClick={() => changeLang("en")}>EN</button>
            <span>/</span>
            <button className={lang === "hi" ? "selected" : ""} onClick={() => changeLang("hi")}>हिं</button>
          </div>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home t={t} lang={lang} />} />
          <Route path="/track" element={<Track t={t} />} />
          <Route path="/officer" element={<Officer t={t} />} />
          <Route path="/dashboard" element={<Dashboard t={t} />} />
          <Route path="*" element={<Home t={t} lang={lang} />} />
        </Routes>
      </main>
      <footer><span><Activity size={16} /> CivicRelay</span><span>{t.tagline} · Uttar Pradesh</span></footer>
    </div>
  );
}

function Home({ t, lang }) {
  const [district, setDistrict] = useState("");
  const [text, setText] = useState("");
  const [formLang, setFormLang] = useState(lang);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  useEffect(() => setFormLang(lang), [lang]);
  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const data = await request("/complaints", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ district, text, language: formLang }),
      });
      setResult(data);
    } catch { setError(t.fileError); } finally { setBusy(false); }
  }
  if (result) return (
    <section className="page narrow">
      <div className="success-card">
        <div className="success-icon"><Check size={26} /></div>
        <p className="eyebrow">{t.complaintSent}</p><h1>{t.filed}</h1>
        <p className="muted">{t.tracking}</p><div className="tracking-code">{result.tracking_id}</div>
        <div className="result-grid">
          <div><small>{t.department}</small><strong>{result.department}</strong></div>
          <div><small>{t.urgency}</small><strong className={`urgency-${result.urgency}`}>{t[`urgency_${result.urgency}`]}</strong></div>
        </div>
        {result.duplicate && <div className="notice"><CircleAlert size={18} /><span>{t.duplicate} <Link to={`/track?id=${result.duplicate.tracking_id}`}>{result.duplicate.tracking_id}</Link>.</span></div>}
        <Link className="button primary wide" to={`/track?id=${result.tracking_id}`}>{t.track} <ArrowRight size={17} /></Link>
        <button className="text-button" onClick={() => { setResult(null); setText(""); }}>{t.fileAnother}</button>
      </div>
    </section>
  );
  return (
    <section className="page form-page">
      <div className="hero-copy">
        <span className="eyebrow"><MapPin size={15} /> UTTAR PRADESH · PUBLIC ACCOUNTABILITY</span>
        <h1>{t.fileTitle}</h1><p>{t.fileIntro}</p>
        <div className="hero-proof"><span><ShieldCheck size={16} /> Transparent tracking</span><span><Activity size={16} /> Department routing</span></div>
      </div>
      <form className="panel complaint-form" onSubmit={submit}>
        <div className="form-heading"><div><span className="step-number">01</span><h2>{t.file}</h2></div><span className="required-note">* Required</span></div>
        <label>{t.language}
          <div className="segmented">
            <button type="button" className={formLang === "en" ? "active" : ""} onClick={() => setFormLang("en")}>English</button>
            <button type="button" className={formLang === "hi" ? "active" : ""} onClick={() => setFormLang("hi")}>हिन्दी</button>
          </div>
        </label>
        <label>{t.district} <span className="asterisk">*</span>
          <select required value={district} onChange={(event) => setDistrict(event.target.value)}>
            <option value="">{t.chooseDistrict}</option>{DISTRICTS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>{t.complaint} <span className="asterisk">*</span>
          <textarea required minLength="8" maxLength="5000" rows="6" value={text} onChange={(event) => setText(event.target.value)} placeholder={t.placeholder} />
          <span className="field-note">{text.length}/5000</span>
        </label>
        <div className="privacy-note"><ShieldCheck size={17} /> {t.privacy}</div>
        {error && <ErrorBanner message={error} />}
        <button className="button primary wide" disabled={busy || text.trim().length < 8 || !district}>
          {busy ? <><LoaderCircle className="spin" size={18} />{t.submitting}</> : <>{t.submit}<ArrowRight size={18} /></>}
        </button>
      </form>
    </section>
  );
}

function Track({ t }) {
  const params = new URLSearchParams(window.location.search);
  const [trackingId, setTrackingId] = useState(params.get("id") || "");
  const [complaint, setComplaint] = useState(null);
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function search(event) {
    if (event) event.preventDefault();
    if (!trackingId.trim()) return;
    setBusy(true); setError(""); setNotice(""); setComplaint(null);
    try { setComplaint(await request(`/complaints/${encodeURIComponent(trackingId.trim())}`)); }
    catch (reason) { setError(reason.status === 404 ? t.notFound : t.loadError); } finally { setBusy(false); }
  }
  useEffect(() => { if (params.get("id")) search(); }, []);
  async function verify(verdict) {
    setVerifying(true); setError("");
    try {
      const updated = await request(`/complaints/${encodeURIComponent(complaint.tracking_id)}/verify`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ verdict }),
      });
      setComplaint(updated); setNotice(t.verified);
    } catch { setError(t.verifyError); } finally { setVerifying(false); }
  }
  return (
    <section className="page narrow">
      <div className="page-intro"><span className="eyebrow">TRACKING · TRANSPARENCY</span><h1>{t.trackTitle}</h1><p>{t.trackIntro}</p></div>
      <form className="search-form panel" onSubmit={search}>
        <label>{t.lookup}<div className="search-row"><input value={trackingId} onChange={(event) => setTrackingId(event.target.value)} placeholder={t.lookupPlaceholder} /><button className="button primary" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18} /> : <><Search size={17} />{t.search}</>}</button></div></label>
      </form>
      {error && <ErrorBanner message={error} />}
      {notice && <div className="notice success-notice"><Check size={18} />{notice}</div>}
      {complaint && <div className="track-result panel">
        <div className="complaint-topline"><div><span className="eyebrow">{t.tracking}</span><h2>{complaint.tracking_id}</h2></div><StatusBadge status={complaint.status} t={t} /></div>
        <p className="complaint-description">{complaint.text}</p>
        <div className="metadata-grid">
          <div><small>{t.department}</small><strong>{complaint.department}</strong></div>
          <div><small>{t.district}</small><strong>{complaint.district}</strong></div>
          <div><small>{t.filedOn}</small><strong>{formatDate(complaint.created_at)}</strong></div>
          <div><small>{t.deadline}</small><strong>{formatDate(complaint.deadline)}</strong></div>
        </div>
        <p className="reason-line"><strong>{t.reason}:</strong> {complaint.classification_reason}</p>
        <div className="timeline-heading"><h3>{t.timeline}</h3><span>{t.escalation}: {complaint.escalation_level}{complaint.escalation_level >= 3 && <small className="block-note">{t.escalationTo}</small>}</span></div>
        {complaint.timeline?.length ? <ol className="timeline">{complaint.timeline.map((item, index) => (
          <li key={`${item.event}-${item.created_at}-${index}`} className={index === 0 ? "first" : ""}>
            <span className="timeline-dot" /><div><strong>{eventLabel(item.event, t)}</strong><p>{item.details}</p><time>{formatDate(item.created_at, true)}</time></div>
          </li>
        ))}</ol> : <EmptyState text={t.noTimeline} />}
        {complaint.status === "pending_verification" && <div className="verify-box"><h3>{t.yesFixed}</h3><p>{t.stillNotFixed}?</p><div className="verify-actions">
          <button className="button primary" disabled={verifying} onClick={() => verify("fixed")}><Check size={17} />{t.yesFixed}</button>
          <button className="button secondary" disabled={verifying} onClick={() => verify("not_fixed")}><X size={17} />{t.notFixed}</button>
        </div></div>}
      </div>}
    </section>
  );
}

function Officer({ t }) {
  const [officerKey, setOfficerKey] = useState(() => sessionStorage.getItem("civicrelay-officer-key") || "");
  const [keyInput, setKeyInput] = useState(() => sessionStorage.getItem("civicrelay-officer-key") || "");
  const [keyAccepted, setKeyAccepted] = useState(() => Boolean(sessionStorage.getItem("civicrelay-officer-key")));
  const [authError, setAuthError] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [details, setDetails] = useState({});
  async function load() {
    setBusy(true); setError("");
    const query = new URLSearchParams();
    if (department) query.set("department", department);
    if (status) query.set("status", status);
    try { setRows(await request(`/complaints?${query}`)); }
    catch { setError(t.loadError); } finally { setBusy(false); }
  }
  useEffect(() => { if (keyAccepted) load(); }, [department, status, keyAccepted]);
  function submitOfficerKey(event) {
    event.preventDefault();
    if (!keyInput) return;
    sessionStorage.setItem("civicrelay-officer-key", keyInput);
    setOfficerKey(keyInput);
    setAuthError("");
    setKeyAccepted(true);
  }
  async function update(event, complaint) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("photo");
    const payload = new FormData();
    payload.append("status", form.get("status"));
    if (file && file.size) payload.append("photo", file);
    setNotice(""); setError("");
    try {
      const updated = await request(`/complaints/${complaint.id}/status`, {
        method: "PATCH", headers: { "X-Officer-Key": officerKey }, body: payload,
      });
      setNotice(`${updated.tracking_id}: ${t.complaintSent}`);
      setDetails((existing) => ({ ...existing, [complaint.id]: updated }));
      await load();
    } catch (reason) {
      if (reason.status === 401) {
        sessionStorage.removeItem("civicrelay-officer-key");
        setOfficerKey("");
        setKeyInput("");
        setKeyAccepted(false);
        setAuthError(t.wrongOfficerKey);
      } else {
        setError(reason.message || t.loadError);
      }
    }
  }
  async function toggleDetails(complaint) {
    if (details[complaint.id]) { setDetails((existing) => ({ ...existing, [complaint.id]: null })); return; }
    try {
      const detail = await request(`/complaints/${complaint.tracking_id}`);
      setDetails((existing) => ({ ...existing, [complaint.id]: detail }));
    } catch { setError(t.loadError); }
  }
  if (!keyAccepted) return (
    <section className="page narrow">
      <div className="page-intro"><span className="eyebrow">DEPARTMENT WORKSPACE</span><h1>{t.officerTitle}</h1><p>{t.enterOfficerKey}</p></div>
      <form className="search-form panel" onSubmit={submitOfficerKey}>
        <label>{t.officerKey}<input type="password" autoComplete="current-password" value={keyInput} onChange={(event) => setKeyInput(event.target.value)} required /></label>
        {authError && <ErrorBanner message={authError} />}
        <button className="button primary wide" type="submit">{t.officer}</button>
      </form>
    </section>
  );
  return (
    <section className="page">
      <div className="page-intro"><span className="eyebrow">DEPARTMENT WORKSPACE</span><h1>{t.officerTitle}</h1><p>{t.officerIntro}</p></div>
      <div className="filter-bar panel">
        <label>{t.department}<select value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">{t.filterDepartment}</option>{DEPARTMENTS.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>{t.status}<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">{t.filterStatus}</option>{["open", "in_progress", "pending_verification", "reopened", "closed"].map((item) => <option key={item} value={item}>{t[`status_${item}`]}</option>)}</select></label>
        <button className="button secondary refresh-button" onClick={load}><Activity size={16} />{t.refresh}</button>
      </div>
      {error && <ErrorBanner message={error} />}
      {notice && <div className="notice success-notice"><Check size={18} />{notice}</div>}
      <div className="officer-list">
        {busy && !rows.length ? <LoadingState t={t} /> : rows.length === 0 ? <EmptyState text={t.noComplaints} /> : rows.map((complaint) => {
          const overdue = complaint.status !== "closed" && new Date(complaint.deadline) < new Date();
          return <article className={`officer-card panel ${overdue ? "overdue" : ""}`} key={complaint.id}>
            <div className="officer-card-header"><div><div className="id-line"><strong>{complaint.tracking_id}</strong>{overdue && <span className="overdue-label"><CircleAlert size={14} />{t.overdue}</span>}</div><p>{complaint.district} · {complaint.department} · <span className={`urgency-${complaint.urgency}`}>{t[`urgency_${complaint.urgency}`]}</span></p></div><StatusBadge status={complaint.status} t={t} /></div>
            <p className="officer-text">{complaint.text}</p>
            <div className="officer-footer"><span>{t.due}: {formatDate(complaint.deadline)}</span><button className="text-button" onClick={() => toggleDetails(complaint)}>{details[complaint.id] ? t.all : t.evidence}<ChevronRight size={15} /></button></div>
            {details[complaint.id] && <EvidencePanel evidence={details[complaint.id].evidence || []} t={t} />}
            <form className="officer-update" onSubmit={(event) => update(event, complaint)}>
              <label>{t.status}<select name="status" defaultValue={complaint.status}><option value="open">{t.status_open}</option><option value="in_progress">{t.status_in_progress}</option><option value="resolved">{t.status_pending_verification}</option><option value="reopened">{t.status_reopened}</option><option value="closed">{t.status_closed}</option></select></label>
              <label className="proof-field">{t.proof}<input name="photo" type="file" accept="image/*" /></label>
              <button className="button primary" type="submit">{t.saveStatus}<ArrowRight size={16} /></button>
            </form>
          </article>;
        })}
      </div>
    </section>
  );
}

function Dashboard({ t }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  async function load() {
    setError(false);
    try { setData(await request("/analytics")); } catch { setError(true); }
  }
  useEffect(() => { load(); }, []);
  const averages = data?.average_resolution_hours_by_department || [];
  const districts = data?.complaints_by_district || [];
  const rates = data?.resolution_accepted_rate_by_department || [];
  const avg = averages.length ? (averages.reduce((sum, item) => sum + item.hours, 0) / averages.length).toFixed(1) : "—";
  const accepted = rates.length ? `${(rates.reduce((sum, item) => sum + item.rate, 0) / rates.length).toFixed(0)}%` : "—";
  return (
    <section className="page">
      <div className="page-intro"><span className="eyebrow">OPEN DATA · PUBLIC ACCOUNTABILITY</span><h1>{t.dashboardTitle}</h1><p>{t.dashboardIntro}</p></div>
      {error ? <div className="panel empty-panel"><ErrorBanner message={t.loadError} /><button className="button secondary" onClick={load}>{t.retry}</button></div> : !data ? <LoadingState t={t} /> : <>
        <div className="metric-grid">
          <Metric icon={<CircleAlert />} label={t.overdue} value={data.overdue_count} detail="Needs attention" tone="orange" />
          <Metric icon={<Activity />} label={t.average} value={avg === "—" ? avg : `${avg}h`} detail={t.avgByDept} tone="blue" />
          <Metric icon={<ShieldCheck />} label={t.accepted} value={accepted} detail={t.acceptedByDept} tone="green" />
          <Metric icon={<ClipboardList />} label={t.complaintsDistrict} value={districts.reduce((sum, row) => sum + row.count, 0)} detail={`${districts.length} districts`} tone="purple" />
        </div>
        <Suspense fallback={<LoadingState t={t} />}>
          <DashboardCharts averages={averages} districts={districts} rates={rates} t={t} />
        </Suspense>
        <section className="repeat-section panel">
          <div className="section-title"><div><span className="eyebrow">LAST 30 DAYS</span><h2>{t.repeatAreas}</h2></div><span className="badge-count">{data.repeat_problem_areas.length}</span></div>
          <p className="muted">{t.repeatHint}</p>
          {data.repeat_problem_areas.length ? <div className="table-scroll"><table><thead><tr><th>{t.district}</th><th>{t.category}</th><th>{t.reports}</th></tr></thead><tbody>{data.repeat_problem_areas.map((area) => <tr key={`${area.district}-${area.category}`}><td><span className="district-highlight"><MapPin size={14} />{area.district}</span></td><td>{area.category}</td><td><span className="badge-count">{area.count}</span></td></tr>)}</tbody></table></div> : <EmptyState text={t.noData} />}
        </section>
      </>}
    </section>
  );
}

function Metric({ icon, label, value, detail, tone }) {
  return <article className={`metric-card ${tone}`}><div className="metric-icon">{icon}</div><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}
function StatusBadge({ status, t }) {
  return <span className={`status-badge status-${status}`}>{t[`status_${status}`] || status.replaceAll("_", " ")}</span>;
}
function EvidencePanel({ evidence, t }) {
  if (!evidence.length) return <div className="evidence-panel"><strong>{t.evidence}</strong><p>{t.noData}</p></div>;
  return <div className="evidence-panel"><strong>{t.evidence} · {t.humanReview}</strong>{evidence.map((item) => <p key={item.id}><span className={`flag-${item.match}`}>{item.match}</span> — {item.reason}</p>)}</div>;
}
function LoadingState({ t }) { return <div className="loading-state"><LoaderCircle className="spin" size={23} /><span>{t.loading}</span></div>; }
function EmptyState({ text }) { return <div className="empty-state"><span className="empty-icon"><ClipboardList size={20} /></span><p>{text}</p></div>; }
function ErrorBanner({ message }) { return <div className="error-banner" role="alert"><CircleAlert size={17} />{message}</div>; }
function formatDate(value, withTime = false) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }).format(new Date(value));
}
function eventLabel(event, t) {
  const labels = {
    filed: t.filedOn, classified: t.reason, escalated: t.escalation,
    resolved: t.status_pending_verification, verified: t.status_closed, reopened: t.status_reopened,
    auto_closed: t.status_closed, status_updated: t.status, evidence_uploaded: t.evidence,
    duplicate_linked: t.duplicate,
  };
  return labels[event] || event.replaceAll("_", " ");
}

export default App;
