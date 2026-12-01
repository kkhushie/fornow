import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BadgeCheck, Check, MapPin, X } from 'lucide-react';
import { api, errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Avatar, BackLink, ErrorState, ProductImage, Spinner, Stars } from '../components/ui.jsx';
import LocationMap from '../components/LocationMap.jsx';
import { APP_NAME } from '../config/brand.js';
import {
  CATEGORIES,
  CONDITIONS,
  daysBetween,
  formatDate,
  formatINR,
  labelOf,
  timeAgo,
  todayStr,
  toInputDate,
} from '../utils/format.js';

function Gallery({ images, title }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    setActive(0);
  }, [images]);
  return (
    <div>
      <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-cream-dim">
        <ProductImage src={images[active]} alt={title} className="h-full w-full" />
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2.5 overflow-x-auto">
          {images.map((img, i) => (
            <button
              key={img}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 p-0 transition ${
                i === active ? 'border-gold-dark' : 'border-transparent opacity-70 hover:opacity-100'
              }`}
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
            >
              <ProductImage src={img} alt="" className="h-full w-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function BookingWidget({ product }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [message, setMessage] = useState('');
  const [check, setCheck] = useState(null); // { available, reason, quote }
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [ranges, setRanges] = useState([]);

  useEffect(() => {
    api
      .get(`/products/${product._id}/booked-dates`)
      .then((res) => setRanges(res.data.ranges))
      .catch(() => setRanges([]));
  }, [product._id]);

  const minStart = [todayStr(), toInputDate(product.availableFrom)].filter(Boolean).sort().pop();
  const maxEnd = toInputDate(product.availableTo) || undefined;

  // Availability check whenever both dates are chosen (debounced).
  useEffect(() => {
    setCheck(null);
    if (!startDate || !endDate) return undefined;
    if (endDate < startDate) {
      setCheck({ available: false, reason: 'End date must be on or after the start date' });
      return undefined;
    }
    let cancelled = false;
    setChecking(true);
    const timer = setTimeout(() => {
      api
        .get(`/products/${product._id}/availability`, { params: { startDate, endDate } })
        .then((res) => !cancelled && setCheck(res.data))
        .catch((err) => !cancelled && setCheck({ available: false, reason: errorMessage(err) }))
        .finally(() => !cancelled && setChecking(false));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setChecking(false);
    };
  }, [startDate, endDate, product._id]);

  const submit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/bookings', { productId: product._id, startDate, endDate, message });
      toast.success('Rental request sent to the owner');
      navigate(`/bookings/${res.data.booking._id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setSubmitting(false);
    }
  };

  if (product.status !== 'active') {
    return (
      <div className="card">
        <p className="rounded-xl bg-cream-dim p-3 text-sm text-ink-soft">
          This listing is currently {product.status} and cannot be rented.
        </p>
      </div>
    );
  }

  const q = check?.quote;
  const days = daysBetween(startDate, endDate);

  return (
    <form className="card flex flex-col gap-3.5" onSubmit={submit}>
      <div>
        <span className="font-display text-2xl font-extrabold text-ink">{formatINR(product.pricePerDay)}</span>
        <span className="text-ink-soft"> / day</span>
      </div>
      <p className="-mt-2 text-sm text-ink-soft">
        Rent for {product.minDays}–{product.maxDays} days
        {product.securityDeposit > 0 && ` · ${formatINR(product.securityDeposit)} refundable deposit`}
      </p>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="field-label">Start date</span>
          <input
            type="date"
            required
            min={minStart}
            max={maxEnd}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="field-label">End date</span>
          <input
            type="date"
            required
            min={startDate || minStart}
            max={maxEnd}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </label>
      </div>

      {checking && <p className="text-sm text-ink-soft">Checking availability…</p>}
      {check && !checking && (
        <div
          className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold ${
            check.available ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'
          }`}
        >
          {check.available ? (
            <>
              <Check className="h-4 w-4 shrink-0" aria-hidden />
              <span>{`Available for ${days} day${days > 1 ? 's' : ''}`}</span>
            </>
          ) : (
            <>
              <X className="h-4 w-4 shrink-0" aria-hidden />
              <span>{check.reason}</span>
            </>
          )}
        </div>
      )}

      {q && check?.available && (
        <dl className="flex flex-col gap-1.5 rounded-xl bg-cream-dim p-3.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-soft">
              {formatINR(q.pricePerDay)} × {q.days} day{q.days > 1 ? 's' : ''}
            </dt>
            <dd className="font-medium text-ink">{formatINR(q.rentalPrice)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-soft">Service fee ({Math.round(q.serviceFeeRate * 100)}%)</dt>
            <dd className="font-medium text-ink">{formatINR(q.serviceFee)}</dd>
          </div>
          {q.securityDeposit > 0 && (
            <div className="flex justify-between">
              <dt className="text-ink-soft">Security deposit (refundable)</dt>
              <dd className="font-medium text-ink">{formatINR(q.securityDeposit)}</dd>
            </div>
          )}
          <div className="mt-1 flex justify-between border-t border-line pt-1.5 font-bold text-ink">
            <dt>Rental total</dt>
            <dd>{formatINR(q.rentalTotal)}</dd>
          </div>
        </dl>
      )}

      <label className="block">
        <span className="field-label">Message to owner (optional)</span>
        <textarea
          rows={3}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="What will you use it for? Pickup time?"
        />
      </label>

      <button
        className="btn btn-primary btn-block"
        type="submit"
        disabled={user ? !check?.available || checking || submitting : false}
      >
        {!user ? 'Log in to request' : submitting ? 'Sending…' : 'Send rental request'}
      </button>
      <p className="text-center text-sm text-ink-soft">You won't pay until the owner approves.</p>

      {ranges.length > 0 && (
        <div className="border-t border-line pt-3">
          <p className="field-label">Already booked</p>
          <ul className="flex flex-col gap-1 text-sm text-ink-soft">
            {ranges.map((r) => (
              <li key={`${r.startDate}-${r.endDate}`}>
                {formatDate(r.startDate, { year: undefined })} – {formatDate(r.endDate)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}

function OwnerPanel({ product, onChange }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const setStatus = async (status) => {
    setBusy(true);
    try {
      const res = await api.patch(`/products/${product._id}/status`, { status });
      onChange(res.data.product);
      toast.success(`Listing marked ${status}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this listing permanently? Pending requests will be cancelled.')) return;
    setBusy(true);
    try {
      await api.delete(`/products/${product._id}`);
      toast.success('Listing deleted');
      navigate('/dashboard/listings');
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="card flex flex-col gap-2.5">
      <h3 className="text-lg font-bold text-ink">Your listing</h3>
      <p className="-mt-1.5 text-sm text-ink-soft">
        Status: <strong className="text-ink">{product.status}</strong>
      </p>
      <Link to={`/listings/${product._id}/edit`} className="btn btn-primary btn-block">
        Edit listing
      </Link>
      {product.status === 'active' ? (
        <button className="btn btn-outline btn-block" disabled={busy} onClick={() => setStatus('inactive')}>
          Make inactive
        </button>
      ) : (
        <button className="btn btn-outline btn-block" disabled={busy} onClick={() => setStatus('active')}>
          Make active
        </button>
      )}
      <Link to="/dashboard/requests" className="btn btn-ghost btn-block">
        Rentals of my products
      </Link>
      <button className="btn btn-danger-ghost btn-block" disabled={busy} onClick={remove}>
        Delete listing
      </button>
    </div>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true });

  const load = useCallback(() => {
    setState({ loading: true });
    api
      .get(`/products/${id}`)
      .then((res) => setState({ loading: false, ...res.data }))
      .catch((err) => setState({ loading: false, error: errorMessage(err) }));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (state.loading) return <Spinner />;
  if (state.error) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-10">
        <ErrorState message={state.error} onRetry={load} />
      </div>
    );
  }

  const { product, reviews, isOwner } = state;
  const owner = product.owner;

  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <BackLink to="/products">Back to products</BackLink>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-8">
          <Gallery images={product.images} title={product.title} />

          <div>
            <div className="mb-3 flex flex-wrap gap-2">
              <span className="chip">{labelOf(CATEGORIES, product.category)}</span>
              <span className="chip chip-soft">Condition: {labelOf(CONDITIONS, product.condition)}</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">{product.title}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-ink-soft">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden />
              <span>
                {product.location.area ? `${product.location.area}, ` : ''}
                {product.location.city}
              </span>
              {product.ratingCount > 0 && (
                <>
                  <span>·</span>
                  <Stars value={product.ratingAvg} count={product.ratingCount} />
                </>
              )}
            </p>
          </div>

          <section className="border-t border-line pt-6">
            <h2 className="mb-2 text-xl font-bold text-ink">About this product</h2>
            <p className="pre-line text-ink-soft">{product.description}</p>
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              <li className="flex justify-between border-b border-line/70 pb-2">
                <span className="text-ink-soft">Rental duration</span>
                <strong className="text-ink">
                  {product.minDays}–{product.maxDays} days
                </strong>
              </li>
              <li className="flex justify-between border-b border-line/70 pb-2">
                <span className="text-ink-soft">Security deposit</span>
                <strong className="text-ink">
                  {product.securityDeposit > 0 ? formatINR(product.securityDeposit) : 'None'}
                </strong>
              </li>
              {(product.availableFrom || product.availableTo) && (
                <li className="flex justify-between pb-2">
                  <span className="text-ink-soft">Offered</span>
                  <strong className="text-ink">
                    {product.availableFrom ? formatDate(product.availableFrom) : 'Now'} –{' '}
                    {product.availableTo ? formatDate(product.availableTo) : 'onwards'}
                  </strong>
                </li>
              )}
            </ul>
          </section>

          <section className="border-t border-line pt-6">
            <h2 className="mb-3 text-xl font-bold text-ink">Pickup location</h2>
            <LocationMap area={product.location.area} title={product.title} />
          </section>

          {owner && (
            <section className="flex items-center gap-4 border-t border-line pt-6">
              <Avatar user={owner} size={52} />
              <div>
                <p className="text-sm text-ink-soft">Owned by</p>
                <Link to={`/users/${owner._id}`} className="inline-flex items-center gap-1 font-bold text-ink hover:text-gold-dark">
                  <span>{owner.name}</span>
                  {owner.isVerified && <BadgeCheck className="h-4 w-4 text-gold-dark" title="Verified campus user" />}
                </Link>
                <p className="text-sm text-ink-soft">
                  {owner.city && `${owner.city} · `}Member since {formatDate(owner.createdAt, { day: undefined })}
                </p>
              </div>
            </section>
          )}

          <section className="border-t border-line pt-6">
            <h2 className="mb-3 text-xl font-bold text-ink">
              Reviews {product.ratingCount > 0 && <span className="font-normal text-ink-soft">({product.ratingCount})</span>}
            </h2>
            {reviews.length === 0 ? (
              <p className="text-ink-soft">No reviews yet.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {reviews.map((r) => (
                  <li key={r._id} className="flex gap-3">
                    <Avatar user={r.reviewer} size={36} />
                    <div>
                      <p>
                        <strong className="text-ink">{r.reviewer?.name || `${APP_NAME} user`}</strong>{' '}
                        <span className="text-sm text-ink-soft">{timeAgo(r.createdAt)}</span>
                      </p>
                      <Stars value={r.rating} />
                      {r.comment && <p className="pre-line text-ink-soft">{r.comment}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="h-fit lg:sticky lg:top-24">
          {isOwner ? (
            <OwnerPanel product={product} onChange={(p) => setState((s) => ({ ...s, product: { ...p, owner } }))} />
          ) : (
            <BookingWidget product={product} />
          )}
        </aside>
      </div>
    </div>
  );
}
