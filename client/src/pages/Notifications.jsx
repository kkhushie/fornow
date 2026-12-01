import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Ban, Bell, CheckCircle2, CreditCard, Flag, Mail, Rocket, RotateCcw, Star } from 'lucide-react';
import { api, errorMessage } from '../api/client.js';
import { EmptyState, ErrorState, Spinner } from '../components/ui.jsx';
import { timeAgo } from '../utils/format.js';

const ICONS = {
  request_received: Mail,
  request_approved: CheckCircle2,
  request_rejected: Ban,
  booking_confirmed: CreditCard,
  booking_cancelled: RotateCcw,
  rental_started: Rocket,
  rental_completed: Flag,
  review_received: Star,
};

export default function Notifications() {
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, items: [], unread: 0 });

  const load = useCallback(() => {
    api
      .get('/notifications')
      .then((res) => setState({ loading: false, items: res.data.items, unread: res.data.unread }))
      .catch((err) => setState({ loading: false, items: [], unread: 0, error: errorMessage(err) }));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refreshBadge = () => window.dispatchEvent(new Event('fornow:notifications'));

  const open = async (n) => {
    if (!n.read) {
      try {
        await api.patch(`/notifications/${n._id}/read`);
        refreshBadge();
      } catch {
        /* still navigate */
      }
    }
    if (n.link) navigate(n.link);
    else load();
  };

  const readAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      refreshBadge();
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (state.loading) return <Spinner />;

  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-extrabold text-ink">Notifications</h1>
        {state.unread > 0 && (
          <button className="btn btn-outline btn-sm" onClick={readAll}>
            Mark all as read
          </button>
        )}
      </div>
      {state.error ? (
        <ErrorState message={state.error} onRetry={load} />
      ) : state.items.length === 0 ? (
        <EmptyState icon={<Bell className="h-10 w-10" />} title="You're all caught up">
          Updates about your requests and bookings will appear here.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {state.items.map((n) => {
            const Icon = ICONS[n.type] || Bell;
            return (
              <li key={n._id}>
                <button
                  className={`card flex w-full items-start gap-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-lift ${
                    n.read ? '' : 'border-gold-dark/50 bg-gold-soft/40'
                  }`}
                  onClick={() => open(n)}
                >
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream-dim text-ink" aria-hidden>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-ink">{n.message}</span>
                    <span className="text-sm text-ink-soft">{timeAgo(n.createdAt)}</span>
                  </span>
                  {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gold-dark" aria-label="Unread" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
