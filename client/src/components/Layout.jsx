import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api/client.js';
import { Avatar } from './ui.jsx';
import { APP_NAME, CAMPUS_EMAIL_DOMAIN, CAMPUS_NAME, TAGLINE } from '../config/brand.js';

function useUnreadCount(user) {
  const [count, setCount] = useState(0);
  const location = useLocation();
  useEffect(() => {
    if (!user) {
      setCount(0);
      return undefined;
    }
    let cancelled = false;
    const load = () =>
      api
        .get('/notifications/unread-count')
        .then((res) => !cancelled && setCount(res.data.unread))
        .catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    const onChange = () => load();
    window.addEventListener('fornow:notifications', onChange);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener('fornow:notifications', onChange);
    };
  }, [user, location.pathname]);
  return count;
}

/** The "forNow" wordmark — half ink, half gold, reused in the nav and footer. */
export function Brand({ size = 'text-xl' }) {
  return (
    <span className={`font-display font-extrabold tracking-tight ${size}`}>
      <span className="text-ink">for</span>
      <span className="text-gold-dark">Now</span>
    </span>
  );
}

const navLinkClass = ({ isActive }) =>
  `rounded-full px-3.5 py-2 text-sm font-semibold transition ${
    isActive ? 'bg-ink/5 text-ink' : 'text-ink-soft hover:bg-ink/5 hover:text-ink'
  }`;

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const unread = useUnreadCount(user);
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
        <Link to="/" className="flex shrink-0 items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-espresso text-gold shadow-soft">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 10.5 12 3l9 7.5" />
              <path d="M5 9.5V20a1 1 0 0 0 1 1h3v-6h6v6h3a1 1 0 0 0 1-1V9.5" />
            </svg>
          </span>
          <Brand />
        </Link>

        <button
          className="rounded-full p-2 text-ink md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label="Menu"
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        <nav
          className={`${
            open ? 'flex' : 'hidden'
          } absolute inset-x-0 top-16 flex-col gap-1 border-b border-line bg-cream px-5 py-3 shadow-soft md:static md:flex md:flex-row md:items-center md:gap-1 md:border-none md:bg-transparent md:p-0 md:shadow-none`}
        >
          {user ? (
            <>
              <NavLink to="/products" className={navLinkClass}>
                Browse
              </NavLink>
              <NavLink to="/listings/new" className={navLinkClass}>
                List a product
              </NavLink>
              <NavLink to="/dashboard" className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink
                to="/notifications"
                className={({ isActive }) =>
                  `relative inline-flex items-center justify-center rounded-full p-2.5 text-ink transition ${isActive ? 'bg-ink/5' : 'hover:bg-ink/5'}`
                }
                aria-label={`Notifications (${unread} unread)`}
              >
                <Bell className="h-5 w-5" />
                {unread > 0 && (
                  <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[0.65rem] font-bold text-white">
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </NavLink>
              <NavLink to="/profile" className="ml-1 flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-ink/5">
                <Avatar user={user} size={30} />
                <span className="text-sm font-semibold text-ink">{user.name.split(' ')[0]}</span>
              </NavLink>
              <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  const { user } = useAuth();
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-8 px-5 py-10">
        <div>
          <Brand size="text-lg" />
          <p className="mt-2 max-w-xs text-sm text-ink-soft">
            {TAGLINE} Exclusively for {CAMPUS_NAME} (@{CAMPUS_EMAIL_DOMAIN}).
          </p>
        </div>
        {user && (
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm font-medium text-ink-soft">
            <Link to="/products" className="hover:text-gold-dark">
              Browse products
            </Link>
            <Link to="/listings/new" className="hover:text-gold-dark">
              Become an owner
            </Link>
            <Link to="/dashboard" className="hover:text-gold-dark">
              My rentals
            </Link>
          </div>
        )}
        <p className="text-sm text-ink-soft">
          © {new Date().getFullYear()} {APP_NAME} · {CAMPUS_NAME}
        </p>
      </div>
    </footer>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
