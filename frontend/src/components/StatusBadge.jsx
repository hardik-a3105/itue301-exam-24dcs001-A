export const STATUS_STYLES = {
  booked: { bg: '#E3EDFF', fg: '#1F4FBF' },
  'in-transit': { bg: '#FFEBD6', fg: '#A24A06' },
  'out-for-delivery': { bg: '#EFE5FF', fg: '#6B35C9' },
  delivered: { bg: '#DDF5E5', fg: '#176B3A' },
  cancelled: { bg: '#E9ECF1', fg: '#5B6578' },
};
export default function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.cancelled;
  return <span className="pill" style={{ background: style.bg, color: style.fg }}><span className="status-dot" />{status.replace(/-/g, ' ')}</span>;
}
