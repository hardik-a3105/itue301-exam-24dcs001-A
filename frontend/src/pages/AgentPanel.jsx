import { useEffect, useState } from 'react';
import { api, asList } from '../api';
import { useAuth } from '../context/AuthContext';

const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

export default function AgentPanel() {
  const { token, logout } = useAuth();
  const [parcels, setParcels] = useState([]);
  const [hubs, setHubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);

  const handleError = (err) => {
    if (err.status === 401) logout();
    else setError(err.message);
  };

  useEffect(() => {
    let active = true;
    Promise.all([api('/parcels', { token }), api('/hubs')])
      .then(([p, h]) => {
        if (active) { setParcels(asList(p, 'parcels')); setHubs(asList(h, 'hubs')); }
      })
      .catch((err) => { if (active) { if (err.status === 401) logout(); else setError(err.message); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, logout]);

  const update = async (kind, id, status) => {
    setBusy(id);
    setError('');
    try {
      const data = await api(kind === 'parcel' ? `/parcels/${id}/status` : `/hubs/${id}`, {
        method: 'PATCH', token, body: kind === 'parcel' ? { status } : undefined,
      });
      if (kind === 'parcel') setParcels((prev) => prev.map((p) => p._id === id ? data.parcel : p));
      else setHubs((prev) => prev.map((h) => h._id === id ? data.hub : h));
    } catch (err) { handleError(err); }
    finally { setBusy(null); }
  };
  return (
    <div className="page">
      <h1 className="page-title">Agent panel</h1>
      <p className="muted page-sub">Update parcel status and manage hubs.</p>
      {error && <p className="alert" role="alert">{error}</p>}
      {loading ? <p className="state-box" role="status">Loading agent tools…</p> : <>
        <h2>Parcels</h2>
        {parcels.length === 0 && <p className="state-box">No parcels yet.</p>}
        <div className="grid">
          {parcels.map((p) => {
            const index = FLOW.indexOf(p.status);
            const next = index >= 0 ? FLOW[index + 1] : null;
            return <article className="panel form-stack" key={p._id}>
              <strong>{p.trackingId}</strong>
              <p>{p.originHubId?.name} to {p.destinationCity}</p>
              <p>{p.weightKg} kg · {p.serviceType} · ₹{p.charge}</p>
              <p>Status: {p.status.replace(/-/g, ' ')}</p>
              {next && <button className="btn btn-primary" disabled={!!busy}
                onClick={() => update('parcel', p._id, next)}>
                {busy === p._id ? 'Updating…' : `Move to ${next.replace(/-/g, ' ')}`}
              </button>}
            </article>;
          })}
        </div>
        <h2>Hubs</h2>
        <div className="grid">
          {hubs.map((h) => <article className="panel form-stack" key={h._id}>
            <strong>{h.name}</strong><p>{h.city} · {h.pincode}</p>
            <p>{h.isOperational ? 'Operational' : 'Not operational'}</p>
            <button className="btn btn-outline" disabled={!!busy} onClick={() => update('hub', h._id)}>
              {busy === h._id ? 'Updating…' : h.isOperational ? 'Mark non-operational' : 'Mark operational'}
            </button>
          </article>)}
        </div>
      </>}
    </div>
  );
}
