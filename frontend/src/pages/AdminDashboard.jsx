import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
export default function AdminDashboard() {
  const { token, logout } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api('/admin/summary', { token }).then(d => { if (active) setSummary(d.summary); })
      .catch(e => { if (active) { if (e.status === 401) logout(); else setError(e.message); } });
    return () => { active = false; };
  }, [token, logout]);
  return <div className="page"><p className="eyebrow">Administration</p><h1 className="page-title">Your network, at a glance.</h1><p className="muted page-sub">A live overview of SwiftParcel operations.</p>
    {error ? <p className="alert" role="alert">{error}</p> : !summary ? <div className="state-box" role="status">Loading overview…</div> : <div className="stats-grid">{[['parcels','Total parcels','↗'],['customers','Customers','◎'],['agents','Delivery agents','↔'],['hubs','Network hubs','⌂']].map(([key,label,icon]) => <article className="panel stat-card" key={key}><span className="stat-icon" aria-hidden="true">{icon}</span><p className="muted">{label}</p><strong>{summary[key]}</strong></article>)}</div>}
    <div className="section-head"><h2>Workspace</h2><span className="muted">Oversee your operations</span></div><div className="grid">{[['parcels','All parcels','View shipments and delivery progress.'],['hubs','Manage hubs','Keep your courier network up to date.'],['users','Registered users','View customer and delivery agent accounts.']].map(([path,title,description]) => <Link className="panel workspace-link" to={`/admin/${path}`} key={path}><h2>{title} <span aria-hidden="true">↗</span></h2><p className="muted">{description}</p></Link>)}</div>
  </div>;
}
