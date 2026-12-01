import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Brand } from '../components/Layout.jsx';
import { APP_NAME, CAMPUS_EMAIL_DOMAIN, CAMPUS_NAME } from '../config/brand.js';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

/**
 * The only way into forNow: Google Sign-In, restricted to campus accounts.
 * The Google script (loaded in index.html) renders its own button into
 * buttonRef — useRef holds that DOM node so we can hand it to Google's
 * imperative renderButton() call once the script is ready.
 */
export function Login() {
  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const buttonRef = useRef(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) {
      setError('Google sign-in is not configured yet (missing VITE_GOOGLE_CLIENT_ID).');
      return undefined;
    }

    let cancelled = false;

    const handleCredential = async (response) => {
      setError('');
      setBusy(true);
      try {
        const user = await loginWithGoogle(response.credential);
        toast.success(`Welcome, ${user.name.split(' ')[0]}!`);
        navigate(location.state?.from || '/dashboard', { replace: true });
      } catch (err) {
        setError(errorMessage(err, 'Could not sign you in. Please try again.'));
        setBusy(false);
      }
    };

    // The GSI script loads asynchronously (see index.html); poll briefly for
    // window.google rather than assuming it's already there on first render.
    let attempts = 0;
    const tryInit = () => {
      if (cancelled) return;
      if (!window.google?.accounts?.id) {
        attempts += 1;
        if (attempts > 100) {
          setError("Couldn't load Google Sign-In. Check your connection and refresh the page.");
          return;
        }
        setTimeout(tryInit, 100);
        return;
      }
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleCredential,
        hd: CAMPUS_EMAIL_DOMAIN, // hints Google's picker toward this Workspace domain
      });
      if (buttonRef.current) {
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: 'outline',
          size: 'large',
          width: 280,
          text: 'continue_with',
        });
      }
    };
    tryInit();

    return () => {
      cancelled = true;
    };
  }, [loginWithGoogle, navigate, location.state]);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[radial-gradient(900px_420px_at_50%_-10%,#f9e7bd,transparent_60%)] px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <Link to="/" className="inline-block">
            <Brand size="text-2xl" />
          </Link>
        </div>
        <div className="card text-center">
          <h1 className="font-display text-2xl font-extrabold text-ink">Sign in</h1>
          <p className="mb-6 mt-1 text-ink-soft">
            {APP_NAME} is exclusively for {CAMPUS_NAME} (<strong className="text-ink">@{CAMPUS_EMAIL_DOMAIN}</strong>) accounts — no outsiders allowed.
            Continue with your college Google account.
          </p>

          {error && <p className="mb-4 rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">{error}</p>}
          {busy && <p className="mb-4 text-sm text-ink-soft">Signing you in…</p>}

          <div className="flex justify-center" ref={buttonRef} />

          <p className="mt-6 text-sm text-ink-soft">
            Only accounts on the {CAMPUS_EMAIL_DOMAIN} domain are allowed at {CAMPUS_NAME}. Any other account
            is rejected after sign-in.
          </p>
        </div>
      </div>
    </div>
  );
}

// There is no separate sign-up: a first-time Google sign-in creates the
// account. /register just lands here so old links and the navbar still work.
export const Register = Login;
