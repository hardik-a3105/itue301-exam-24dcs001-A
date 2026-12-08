import useApiList from '../hooks/useApiList';
export default function AdminUsers() {
  const { items, loading, error } = useApiList('/admin/users', 'users');
  return <div className="page"><p className="eyebrow">Account directory</p><h1 className="page-title">Registered users</h1><p className="muted page-sub">Customers, delivery agents and administrators.</p>{error && <p className="alert" role="alert">{error}</p>}{loading ? <div className="state-box" role="status">Loading users…</div> : <div className="table-wrap"><table><caption>{items.length} registered users</caption><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Joined</th></tr></thead><tbody>{items.map(u => <tr key={u._id}><td><strong>{u.name}</strong></td><td>{u.email}</td><td>{u.phone || '—'}</td><td><span className="pill role-badge">{u.role}</span></td><td>{new Date(u.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></div>}</div>;
}
