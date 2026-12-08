import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, asList, unwrap } from '../api';
import ParcelCard from '../components/ParcelCard';

const FILTERS = ['All', 'booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'];

export default function MyParcelsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  const [cancellingId, setCancellingId] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api('/parcels/my', { token });
        if (active) setParcels(asList(data, 'parcels'));
      } catch (err) {
        if (!active) return;
        if (err.status === 401) {
          logout();
          navigate('/');
          return;
        }
        setError('Unable to load your parcels. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token, logout, navigate]);

  // Client-side filter: derived at render time, full array stays in state
  const visible = filter === 'All' ? parcels : parcels.filter((p) => p.status === filter);

  const handleCancel = async (trackingId) => {
    const target = parcels.find((p) => p.trackingId === trackingId);
    if (!target) return;
    setActionError('');
    setCancellingId(trackingId);
    try {
      const data = await api(`/parcels/${target._id}/cancel`, { method: 'PATCH', token });
      const updated = unwrap(data, 'parcel');
      // Update just this parcel from the response (no re-fetch)
      setParcels((prev) => prev.map((p) => (p._id === target._id ? { ...p, ...updated } : p)));
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setActionError(err.message);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">My parcels</h1>
          {!loading && !error && (
            <p className="muted page-sub">
              Showing {visible.length} of {parcels.length}
            </p>
          )}
        </div>
        <label className="field field-inline">
          <span>Status</span>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} disabled={loading || !!error}>
            {FILTERS.map((f) => (
              <option key={f} value={f}>{f === 'All' ? 'All' : f.replace(/-/g, ' ')}</option>
            ))}
          </select>
        </label>
      </div>

      {actionError && <p className="alert" role="alert">{actionError}</p>}

      {loading && (
        <div className="state-box" role="status">
          <span className="spinner" aria-hidden="true" /> Loading your parcels…
        </div>
      )}

      {!loading && error && <p className="alert" role="alert">{error}</p>}

      {!loading && !error && parcels.length === 0 && (
        <div className="state-box">
          <p>You haven't booked any parcels yet.</p>
          <Link to="/book" className="btn btn-primary">Book your first parcel</Link>
        </div>
      )}

      {!loading && !error && parcels.length > 0 && visible.length === 0 && (
        <div className="state-box"><p>No parcels with this status.</p></div>
      )}

      <div className="grid">
        {visible.map((p) => (
          <ParcelCard
            key={p._id || p.trackingId}
            trackingId={p.trackingId}
            destinationCity={p.destinationCity}
            weightKg={p.weightKg}
            serviceType={p.serviceType}
            status={p.status}
            charge={p.charge}
            originHub={p.originHubId?.name}
            cancelling={cancellingId === p.trackingId}
            onCancel={handleCancel}
          />
        ))}
      </div>
    </div>
  );
}
