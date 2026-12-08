import { useState } from 'react';
import useApiList from '../hooks/useApiList';
import { api } from '../api';
export default function ManageHubs() {
  const { items, setItems, loading, error, setError, token, logout } = useApiList('/hubs', 'hubs');
  const [busy, setBusy] = useState(null);
  const toggle = async (hub) => {
    setBusy(hub._id); setError('');
    try { const data = await api(`/hubs/${hub._id}`, { method: 'PATCH', token }); setItems(prev => prev.map(h => h._id === hub._id ? data.hub : h)); }
    catch (err) { if (err.status === 401) logout(); else setError(err.message); }
    finally { setBusy(null); }
  };
  return <div className="page"><p className="eyebrow">Network operations</p><h1 className="page-title">Manage hubs</h1><p className="muted page-sub">{items.filter(h => h.isOperational).length} operational · {items.length} locations in your network</p>
    {error && <p className="alert" role="alert">{error}</p>}
    {loading ? <div className="state-box" role="status">Loading hubs…</div> : <div className="grid">{items.map(h => <article className="panel hub-card" key={h._id}><div className="hub-top"><span className="hub-icon" aria-hidden="true">⌂</span><span className={`pill ${h.isOperational ? 'operational' : 'offline'}`}><span className="status-dot" />{h.isOperational ? 'Operational' : 'Not operational'}</span></div><h2>{h.name}</h2><p className="muted">{h.city} <span aria-hidden="true">·</span> {h.pincode}</p><button className="btn btn-outline" disabled={!!busy} onClick={() => toggle(h)}>{busy === h._id ? 'Updating…' : h.isOperational ? 'Mark non-operational' : 'Mark operational'}</button></article>)}</div>}
  </div>;
}
