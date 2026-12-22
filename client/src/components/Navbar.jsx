import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, role, isAuthenticated, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    setMenuOpen(false);
    navigate('/login');
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-brand" onClick={closeMenu}>
          EventPass
        </Link>

        {/* Mobile hamburger toggle */}
        <button
          type="button"
          className="navbar-toggle"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? '✕' : '☰'}
        </button>

        <div className={`navbar-links ${menuOpen ? 'open' : ''}`}>
          <Link to="/" onClick={closeMenu}>
            Events
          </Link>

          {isAuthenticated && role === 'attendee' && (
            <Link to="/my-tickets" onClick={closeMenu}>
              My Tickets
            </Link>
          )}

          {isAuthenticated && role === 'organiser' && (
            <>
              <Link to="/create-event" onClick={closeMenu}>
                Create Event
              </Link>
              <Link to="/check-in" onClick={closeMenu}>
                Check-In
              </Link>
              <Link to="/dashboard" onClick={closeMenu}>
                Dashboard
              </Link>
            </>
          )}

          {!isAuthenticated ? (
            <>
              <Link to="/login" onClick={closeMenu}>
                Log in
              </Link>
              <Link to="/signup" className="btn-nav-primary" onClick={closeMenu}>
                Sign up
              </Link>
            </>
          ) : (
            <div className="navbar-user">
              <span className="user-badge">
                {user?.full_name} ({role})
              </span>
              <button
                type="button"
                className="btn-nav-logout"
                onClick={handleLogout}
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}