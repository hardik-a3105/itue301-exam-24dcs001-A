import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useApiList from '../hooks/useApiList';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';

const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];
export default function ManageParcels() {
  const { role } = useAuth();
  const { items, setItems, loading, error, setError, token, logout } = useApiList('/parcels', 'parcels');
  const [filter, setFilter] = useState('All');
  const [busy, setBusy] = useState(null);
  const visible = filter === 'All' ? items : items.filter(p => p.status === filter);
  const update = async (parcel, status) => {
    setBusy(parcel._id); setError('');
    try {
      const data = await api(`/parcels/${parcel._id}/status`, { method: 'PATCH', token, body: { status } });
      setItems(prev => prev.map(p => p._id === parcel._id ? { ...p, ...data.parcel, customerId: p.customerId } : p));
    } catch (err) { if (err.status === 401) logout(); else setError(err.message); }
    finally { setBusy(null); }
  };
  return <div className="page">
    <div className="page-head"><div><p className="eyebrow">{role === 'admin' ? 'Administration' : 'Agent workspace'}</p><h1 className="page-title">Manage parcels</h1><p className="muted page-sub">Follow every shipment. Keep deliveries moving.</p></div>
      <label className="field field-inline"><span>Status</span><select aria-label="Status" value={filter} onChange={e => setFilter(e.target.value)}>{['All', ...FLOW, 'cancelled'].map(s => <option key={s} value={s}>{s.replace(/-/g, ' ')}</option>)}</select></label></div>
    {error && <p className="alert" role="alert">{error}</p>}
    {loading ? <div className="state-box" role="status"><span className="spinner" />Loading parcels…</div> : <div className="table-wrap"><table><caption>{visible.length} shown · latest {items.length} parcels</caption><thead><tr><th>Shipment</th><th>Route</th><th>Service</th><th>Charge</th><th>Status</th>{role === 'agent' && <th>Next action</th>}</tr></thead><tbody>
      {visible.map(p => { const i = FLOW.indexOf(p.status); const next = i >= 0 ? FLOW[i + 1] : null; return <tr key={p._id}><td><strong className="tracking">{p.trackingId}</strong><small>{p.customerId?.name || 'Customer'}</small></td><td>{p.originHubId?.city || 'Origin hub'}<small>→ {p.destinationCity}</small></td><td><span className={p.serviceType === 'express' ? 'tag-express' : 'muted'}>{p.serviceType}</span><small>{p.weightKg} kg</small></td><td className="money">₹{p.charge}</td><td><StatusBadge status={p.status} /></td>{role === 'agent' && <td>{next ? <button className="btn btn-outline btn-small" disabled={!!busy} onClick={() => update(p, next)}>{busy === p._id ? 'Updating…' : `Move to ${next.replace(/-/g, ' ')}`}</button> : <span className="muted">Complete</span>}</td>}</tr>; })}
      {!visible.length && <tr><td colSpan={role === 'agent' ? 6 : 5} className="empty-cell">No parcels with this status.</td></tr>}
    </tbody></table></div>}
  </div>;
}
