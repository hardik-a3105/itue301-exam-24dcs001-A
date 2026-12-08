// Presentational only: receives data + callbacks, never calls the API.
const STATUS_STYLES = {
  booked: { bg: '#E3EDFF', fg: '#1F4FBF' }, // blue
  'in-transit': { bg: '#FFEBD6', fg: '#A24A06' }, // orange
  'out-for-delivery': { bg: '#EFE5FF', fg: '#6B35C9' }, // purple
  delivered: { bg: '#DDF5E5', fg: '#176B3A' }, // green
  cancelled: { bg: '#E9ECF1', fg: '#5B6578' }, // grey
};

const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

export default function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
  originHub, // optional extra
  cancelling = false, // optional extra
}) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.cancelled;
  const step = FLOW.indexOf(status);
  const isExpress = serviceType === 'express';

  return (
    <article className={`parcel ${status === 'cancelled' ? 'is-cancelled' : ''}`}>
      <header className="parcel-head">
        <div>
          <p className="parcel-id">{trackingId}</p>
          {originHub && <p className="parcel-route">{originHub} to {destinationCity}</p>}
        </div>
        <span className="pill" style={{ background: style.bg, color: style.fg }}>
          <span className="status-dot" />
          {status.replace(/-/g, ' ')}
        </span>
      </header>

      {step >= 0 && (
        <ol className="rail" aria-label={`Progress: ${status.replace(/-/g, ' ')}`}>
          {FLOW.map((s, i) => (
            <li key={s} className={i <= step ? 'done' : ''} title={s.replace(/-/g, ' ')} aria-label={s.replace(/-/g, ' ')} aria-current={i === step ? 'step' : undefined} />
          ))}
        </ol>
      )}

      <div className="perf" aria-hidden="true" />

      <dl className="parcel-meta">
        <div>
          <dt>Destination</dt>
          <dd>{destinationCity}</dd>
        </div>
        <div>
          <dt>Weight</dt>
          <dd>{weightKg} kg</dd>
        </div>
        <div>
          <dt>Service</dt>
          <dd>{isExpress ? 'Express' : 'Standard'}</dd>
        </div>
        <div>
          <dt>Charge</dt>
          <dd className="parcel-charge">₹{charge}</dd>
        </div>
      </dl>

      {(isExpress || status === 'booked') && (
        <footer className="parcel-foot">
          {isExpress ? <span className="tag-express">EXPRESS</span> : <span />}
          {status === 'booked' && (
            <button
              type="button"
              className="btn btn-danger-outline"
              disabled={cancelling}
              onClick={() => onCancel?.(trackingId)}
            >
              {cancelling ? 'Cancelling…' : 'Cancel'}
            </button>
          )}
        </footer>
      )}
    </article>
  );
}
