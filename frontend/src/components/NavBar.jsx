import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { customer, role, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const close = () => setOpen(false);

  const handleLogout = () => {
    close();
    logout();
    navigate('/');
  };

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link to={role === 'agent' ? '/agent' : '/my-parcels'} className="brand" onClick={close}>
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
              <path d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3Z" />
              <path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" />
            </svg>
          </span>
          SwiftParcel
        </Link>

        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="nav-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="sr-only">Menu</span>
          <span className="bars" aria-hidden="true" />
        </button>

        <nav id="nav-menu" className={`nav-menu ${open ? 'is-open' : ''}`}>
          {role === 'agent' ? (
            <NavLink to="/agent" onClick={close}>Agent panel</NavLink>
          ) : (
            <>
              <NavLink to="/book" onClick={close}>Book a parcel</NavLink>
              <NavLink to="/my-parcels" onClick={close}>My parcels</NavLink>
            </>
          )}
          <span className="nav-user">{customer?.name || role}</span>
          <button type="button" className="btn btn-ghost-light" onClick={handleLogout}>
            Log out
          </button>
        </nav>
      </div>
    </header>
  );
}
