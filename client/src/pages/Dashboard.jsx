import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, useParams } from 'react-router-dom';
import { CreditCard, Hand, Inbox, Luggage, Plus, Star, Tag } from 'lucide-react';
import { api, errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState, ErrorState, ProductImage, Spinner, StatusBadge } from '../components/ui.jsx';
import { APP_NAME } from '../config/brand.js';
import { formatDate, formatDateTime, formatINR, PAYMENT_STATUS_LABEL, labelOf, PAYMENT_METHODS } from '../utils/format.js';

const TABS = [
  { key: 'rentals', label: 'My rentals' },
  { key: 'requests', label: 'Rentals of my products' },
  { key: 'listings', label: 'My listings' },
  { key: 'payments', label: 'Payments' },
];

const STATUS_FILTERS = ['', 'pending', 'approved', 'confirmed', 'active', 'overdue', 'completed', 'rejected', 'cancelled'];

function useLoader(fetcher) {
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  const load = useCallback(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    fetcher()
      .then((data) => !cancelled && setState({ loading: false, data, error: '' }))
      .catch((err) => !cancelled && setState({ loading: false, data: null, error: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [fetcher]);
  useEffect(() => load(), [load]);
  return { ...state, reload: load };
}

function BookingList({ as }) {
  const [status, setStatus] = useState('');
  const fetcher = useCallback(
    () => api.get('/bookings', { params: { as, status: status || undefined } }).then((r) => r.data.items),
    [as, status]
  );
  const { loading, data, error, reload } = useLoader(fetcher);

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s || 'all'}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
              status === s ? 'border-espresso bg-espresso text-cream' : 'border-line bg-surface text-ink-soft hover:border-gold'
            }`}
            onClick={() => setStatus(s)}
          >
            {s ? s[0].toUpperCase() + s.slice(1) : 'All'}
          </button>
        ))}
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : data.length === 0 ? (
        as === 'renter' ? (
          <EmptyState
            icon={<Luggage className="h-10 w-10" />}
            title="No rentals here yet"
            action={
              <Link className="btn btn-primary" to="/products">
                Find something to rent
              </Link>
            }
          >
            When you request a product, it will show up here.
          </EmptyState>
        ) : (
          <EmptyState icon={<Inbox className="h-10 w-10" />} title="No rental requests yet">
            Requests from renters for your products will appear here.
          </EmptyState>
        )
      ) : (
        <ul className="flex flex-col gap-3">
          {data.map((b) => {
            const other = as === 'renter' ? b.owner : b.renter;
            const title = b.product?.title || b.productSnapshot?.title || 'Deleted listing';
            return (
              <li key={b._id}>
                <Link
                  to={`/bookings/${b._id}`}
                  className="card flex gap-4 transition hover:-translate-y-0.5 hover:shadow-lift"
                >
                  <ProductImage
                    src={b.product?.images?.[0] || b.productSnapshot?.image}
                    alt={title}
                    className="h-20 w-20 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold text-ink">{title}</h3>
                      <StatusBadge status={b.displayStatus} />
                    </div>
                    <p className="text-sm text-ink-soft">
                      {formatDate(b.startDate)} → {formatDate(b.endDate)} · {b.days} day{b.days > 1 ? 's' : ''}
                    </p>
                    <p className="text-sm">
                      {as === 'renter' ? 'Owner' : 'Renter'}: <strong className="text-ink">{other?.name || `${APP_NAME} user`}</strong>
                      {' · '}
                      {formatINR(b.rentalTotal)}
                      {' · '}
                      <span className="text-ink-soft">{PAYMENT_STATUS_LABEL[b.paymentStatus]}</span>
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function MyListings() {
  const fetcher = useCallback(() => api.get('/products/mine').then((r) => r.data.items), []);
  const { loading, data, error, reload } = useLoader(fetcher);
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (data.length === 0) {
    return (
      <EmptyState
        icon={<Tag className="h-10 w-10" />}
        title="You haven't listed anything yet"
        action={
          <Link className="btn btn-primary" to="/listings/new">
            List your first product
          </Link>
        }
      >
        Earn money from things you don't use every day.
      </EmptyState>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {data.map((p) => (
        <li key={p._id} className="card flex gap-4">
          <ProductImage src={p.images?.[0]} alt={p.title} className="h-20 w-20 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-ink">
                <Link to={`/products/${p._id}`} className="hover:text-gold-dark">
                  {p.title}
                </Link>
              </h3>
              <span className={`badge ${p.status === 'active' ? 'badge-green' : 'badge-grey'}`}>{p.status}</span>
            </div>
            <p className="flex flex-wrap items-center gap-1 text-sm text-ink-soft">
              <span>
                {formatINR(p.pricePerDay)}/day · {p.location.city}
              </span>
              {p.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  · <Star className="h-3.5 w-3.5 fill-[#e0a21b] text-[#e0a21b]" aria-hidden /> {p.ratingAvg} ({p.ratingCount})
                </span>
              )}
            </p>
            <div className="mt-2 flex gap-2">
              <Link to={`/products/${p._id}`} className="btn btn-ghost btn-sm">
                View
              </Link>
              <Link to={`/listings/${p._id}/edit`} className="btn btn-outline btn-sm">
                Edit
              </Link>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Payments() {
  const fetcher = useCallback(() => api.get('/payments').then((r) => r.data.items), []);
  const { loading, data, error, reload } = useLoader(fetcher);
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (data.length === 0) return <EmptyState icon={<CreditCard className="h-10 w-10" />} title="No payments yet" />;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-soft">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left text-ink-soft">
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="px-4 py-3 font-medium">Rental</th>
            <th className="px-4 py-3 font-medium">Type</th>
            <th className="px-4 py-3 font-medium">Method</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {data.map((p) => (
            <tr key={p._id} className="border-b border-line/70 last:border-0">
              <td className="px-4 py-3 text-ink-soft">{formatDateTime(p.createdAt)}</td>
              <td className="px-4 py-3">
                {p.booking ? (
                  <Link to={`/bookings/${p.booking._id}`} className="link">
                    {p.booking.productSnapshot?.title || 'Booking'}
                  </Link>
                ) : (
                  '—'
                )}
                <div className="text-xs text-ink-soft">{p.transactionId}</div>
              </td>
              <td className="px-4 py-3">{p.type === 'refund' ? 'Refund' : 'Payment'}</td>
              <td className="px-4 py-3">{labelOf(PAYMENT_METHODS, p.method)}</td>
              <td className="px-4 py-3">{p.status}</td>
              <td className={`px-4 py-3 text-right font-semibold ${p.type === 'refund' ? 'text-success' : 'text-ink'}`}>
                {p.type === 'refund' ? '+' : '−'}
                {formatINR(p.amount)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Dashboard() {
  const { tab = 'rentals' } = useParams();
  const { user } = useAuth();
  if (!TABS.some((t) => t.key === tab)) return <Navigate to="/dashboard" replace />;

  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            <span>Hi, {user.name.split(' ')[0]}</span>
            <Hand className="h-7 w-7 text-gold-dark" aria-hidden />
          </h1>
          <p className="text-ink-soft">Manage your rentals, requests and listings.</p>
        </div>
        <Link to="/listings/new" className="btn btn-gold">
          <Plus className="h-4 w-4" /> List a product
        </Link>
      </div>

      <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <NavLink
            key={t.key}
            to={t.key === 'rentals' ? '/dashboard' : `/dashboard/${t.key}`}
            end
            className={({ isActive }) =>
              `whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-semibold transition ${
                isActive ? 'border-gold-dark text-ink' : 'border-transparent text-ink-soft hover:text-ink'
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>

      <div>
        {tab === 'rentals' && <BookingList key="renter" as="renter" />}
        {tab === 'requests' && <BookingList key="owner" as="owner" />}
        {tab === 'listings' && <MyListings />}
        {tab === 'payments' && <Payments />}
      </div>
    </div>
  );
}
