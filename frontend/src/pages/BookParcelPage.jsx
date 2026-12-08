import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, asList, unwrap } from '../api';
import { BASE_FEE, EXPRESS_MULTIPLIER, PER_KG, calcCharge } from '../utils/charge';

export default function BookParcelPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [hubsError, setHubsError] = useState('');

  // Controlled inputs
  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [serviceType, setServiceType] = useState('standard');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [booked, setBooked] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api('/hubs');
        if (active) setHubs(asList(data, 'hubs').filter((h) => h.isOperational !== false));
      } catch {
        if (active) setHubsError('Unable to load hubs. Please refresh the page.');
      } finally {
        if (active) setHubsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Derived during render (not stored in state)
  const weight = Number(weightKg);
  const weightValid = weightKg !== '' && Number.isFinite(weight) && weight >= 0.1 && weight <= 30;
  const estimate = weightValid ? calcCharge(weight, serviceType) : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!originHubId) return setError('Choose an origin hub.');
    if (!destinationCity.trim()) return setError('Enter a destination city.');
    if (!weightValid) return setError('Weight must be between 0.1 and 30 kg.');

    setSubmitting(true);
    try {
      const data = await api('/parcels', {
        method: 'POST',
        token,
        body: { originHubId, destinationCity: destinationCity.trim(), weightKg: weight, serviceType },
      });
      setBooked(unwrap(data, 'parcel'));
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/');
        return;
      }
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setBooked(null);
    setOriginHubId('');
    setDestinationCity('');
    setWeightKg('');
    setServiceType('standard');
  };

  if (booked) {
    return (
      <div className="page">
        <section className="confirm">
          <p className="confirm-kicker">Parcel booked</p>
          <h1 className="confirm-id">{booked.trackingId}</h1>
          <p className="muted">Keep this tracking ID. You can follow the parcel on My parcels.</p>
          {booked.charge != null && <p className="confirm-charge">Charge: ₹{booked.charge}</p>}
          <div className="row">
            <Link to="/my-parcels" className="btn btn-primary">Go to My parcels</Link>
            <button type="button" className="btn btn-outline" onClick={reset}>Book another</button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="page">
      <h1 className="page-title">Book a parcel</h1>
      <p className="muted page-sub">Pick a hub, tell us where it's going, and see the price as you type.</p>

      <div className="book-grid">
        <form className="panel form-stack" onSubmit={handleSubmit}>
          <label className="field">
            <span>Origin hub</span>
            <select value={originHubId} onChange={(e) => setOriginHubId(e.target.value)} disabled={hubsLoading}>
              <option value="">{hubsLoading ? 'Loading hubs…' : 'Select a hub'}</option>
              {hubs.map((h) => (
                <option key={h._id} value={h._id}>
                  {h.name} · {h.city}
                </option>
              ))}
            </select>
            {hubsError && <small className="field-error">{hubsError}</small>}
          </label>

          <label className="field">
            <span>Destination city</span>
            <input value={destinationCity} onChange={(e) => setDestinationCity(e.target.value)} placeholder="e.g. Pune" />
          </label>

          <label className="field">
            <span>Weight (kg)</span>
            <input
              type="number"
              inputMode="decimal"
              min="0.1"
              max="30"
              step="0.1"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="0.1 to 30"
            />
          </label>

          <fieldset className="field">
            <legend>Service type</legend>
            <div className="segmented">
              {['standard', 'express'].map((t) => (
                <label key={t} className={serviceType === t ? 'on' : ''}>
                  <input
                    type="radio"
                    name="serviceType"
                    value={t}
                    checked={serviceType === t}
                    onChange={() => setServiceType(t)}
                  />
                  {t === 'standard' ? 'Standard' : 'Express'}
                </label>
              ))}
            </div>
          </fieldset>

          {error && <p className="alert" role="alert">{error}</p>}

          <button className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Booking…' : 'Book parcel'}
          </button>
        </form>

        <aside className="quote" aria-live="polite">
          <p className="quote-label">Estimated charge</p>
          <p className="quote-amount">₹{estimate ?? '___'}</p>
          <ul className="quote-lines">
            <li><span>Base fee</span><span>₹{BASE_FEE}</span></li>
            <li><span>Weight ({weightValid ? weight : 0} kg × ₹{PER_KG})</span><span>₹{weightValid ? PER_KG * weight : 0}</span></li>
            {serviceType === 'express' && <li><span>Express</span><span>× {EXPRESS_MULTIPLIER}</span></li>}
          </ul>
          <p className="quote-note">The final charge is calculated by the server when you book.</p>
        </aside>
      </div>
    </div>
  );
}
