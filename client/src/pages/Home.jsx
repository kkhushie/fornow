import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Handshake, Lock, MapPin, MessageCircle, RotateCcw } from 'lucide-react';
import { api } from '../api/client.js';
import ProductCard from '../components/ProductCard.jsx';
import HeroArt from '../components/HeroArt.jsx';
import { Spinner } from '../components/ui.jsx';
import { CATEGORIES, formatINR } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { APP_NAME, CAMPUS_EMAIL_DOMAIN, CAMPUS_NAME } from '../config/brand.js';

const RING_COLORS = ['bg-gold-soft', 'bg-success-soft', 'bg-info-soft', 'bg-danger-soft', 'bg-cream-dim'];

const TRUST_ITEMS = [
  [Handshake, `${CAMPUS_NAME} students only`, `Verified @${CAMPUS_EMAIL_DOMAIN} accounts`],
  [Lock, 'Secure checkout', 'Clear pricing, no surprises'],
  [RotateCcw, 'Easy returns', 'Deposit back, minus damage'],
  [MessageCircle, '7-day support', "We're around when you need us"],
];

const STEPS = [
  ['1', 'Find it', `Search by product, ${CAMPUS_NAME} pickup spot, price and the dates you need it.`],
  ['2', 'Request it', 'Send a rental request. The owner approves or declines.'],
  ['3', 'Pay & pick up', 'Pay securely to confirm the booking, then collect on campus.'],
  ['4', 'Return & review', 'Return it on time, get your deposit back and leave a review.'],
];

function StatBlock({ value, label, last }) {
  return (
    <div className={`flex-1 px-4 text-center sm:border-r sm:border-line ${last ? 'sm:border-r-0' : ''}`}>
      <p className="font-display text-2xl font-extrabold text-ink sm:text-3xl">{value}</p>
      <p className="mt-0.5 text-sm text-ink-soft">{label}</p>
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [area, setArea] = useState('');
  const [latest, setLatest] = useState(null);
  const [total, setTotal] = useState(null);

  useEffect(() => {
    if (!user) {
      setLatest(null);
      setTotal(null);
      return undefined;
    }
    let cancelled = false;
    api
      .get('/products', { params: { limit: 9, sort: 'newest' } })
      .then((res) => {
        if (cancelled) return;
        setLatest(res.data.items);
        setTotal(res.data.total);
      })
      .catch(() => !cancelled && setLatest([]));
    return () => {
      cancelled = true;
    };
  }, [user]);

  const search = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (area.trim()) params.set('area', area.trim());
    navigate(`/products?${params.toString()}`);
  };

  const [featured, ...rest] = latest || [];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-[radial-gradient(1100px_480px_at_82%_-8%,#fbd58b55,transparent_60%),linear-gradient(120deg,#241a10,#3a2a17_55%,#6b4a1f)] text-cream">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-5 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="mb-4 inline-flex items-center rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-gold-light">
              {CAMPUS_NAME} campus only · @{CAMPUS_EMAIL_DOMAIN}
            </p>
            <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Why buy it,
              <br />
              when you can <span className="text-gold">rent it</span>, {APP_NAME}?
            </h1>
            <p className="mt-5 max-w-md text-base text-cream/80 sm:text-lg">
              Cameras, projectors, cycles, tools and more — rented by the day exclusively among {CAMPUS_NAME} students.
            </p>

            {user ? (
              <form
                onSubmit={search}
                className="mt-7 flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-lift sm:flex-row sm:items-center sm:rounded-full"
              >
                <input
                  aria-label="What do you need?"
                  placeholder="What do you need? e.g. DSLR, tent, drill"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="w-full flex-1 rounded-full border-none bg-transparent px-4 py-2.5 text-ink placeholder:text-ink-soft focus:outline-none"
                />
                <span className="hidden h-6 w-px bg-line sm:block" aria-hidden />
                <input
                  aria-label="Campus pickup spot"
                  placeholder="Spot (e.g. HOR, CEP)"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full rounded-full border-none bg-transparent px-4 py-2.5 text-ink placeholder:text-ink-soft focus:outline-none sm:w-44"
                />
                <button className="btn btn-gold w-full sm:w-auto" type="submit">
                  Search
                </button>
              </form>
            ) : (
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link to="/login" className="btn btn-gold">
                  Sign in with @{CAMPUS_EMAIL_DOMAIN}
                </Link>
                <span className="text-sm text-cream/75">No outsiders — campus login required to browse or rent.</span>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-cream/75">
              {TRUST_ITEMS.slice(0, 3).map(([Icon, label]) => (
                <span key={label} className="inline-flex items-center gap-1.5">
                  <Icon className="h-4 w-4 text-gold-light" aria-hidden /> {label}
                </span>
              ))}
            </div>
          </div>

          <div className="hidden justify-center md:flex">
            <HeroArt />
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 sm:flex-row">
          <StatBlock value={total !== null ? `${total}+` : CAMPUS_NAME} label={total !== null ? 'Products listed' : 'Campus marketplace'} />
          <StatBlock value={CATEGORIES.length} label="Categories to browse" />
          <StatBlock value="5%" label="Flat service fee" />
          <StatBlock value="24/7" label="Online, anytime" last />
        </div>
      </section>

      {/* Trust / feature strip */}
      <section className="mx-auto max-w-6xl px-5 py-10">
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          {TRUST_ITEMS.map(([Icon, title, text]) => (
            <div key={title} className="rounded-2xl border border-line bg-surface p-4 text-center shadow-soft sm:text-left">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gold-soft text-espresso" aria-hidden>
                <Icon className="h-5 w-5" />
              </div>
              <p className="mt-2 font-semibold text-ink">{title}</p>
              <p className="text-sm text-ink-soft">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-6xl px-5 py-6">
        <h2 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">What are you renting today?</h2>
        <div className="mt-6 flex gap-5 overflow-x-auto pb-2 sm:grid sm:grid-cols-5 sm:gap-6 sm:overflow-visible lg:grid-cols-10">
          {CATEGORIES.map((c, i) => {
            const Icon = c.icon;
            return (
              <Link
                key={c.value}
                to={`/products?category=${c.value}`}
                className="group flex shrink-0 flex-col items-center gap-2 text-center"
              >
                <span
                  className={`grid h-16 w-16 place-items-center rounded-full text-ink shadow-soft transition group-hover:scale-105 ${RING_COLORS[i % RING_COLORS.length]}`}
                >
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <span className="w-16 text-xs font-semibold text-ink-soft">{c.label}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured + recently listed (signed-in DAIICT members only) */}
      <section className="mx-auto max-w-6xl px-5 py-10">
        {!user ? (
          <div className="card flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
            <div>
              <h2 className="font-display text-xl font-extrabold text-ink sm:text-2xl">
                {CAMPUS_NAME} members-only listings
              </h2>
              <p className="mt-1 text-ink-soft">
                Sign in with your <strong className="text-ink">@{CAMPUS_EMAIL_DOMAIN}</strong> Google account to view items, prices, and campus pickup spots.
              </p>
            </div>
            <Link to="/login" className="btn btn-primary shrink-0">
              Sign in with Google
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-6 flex items-end justify-between">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">Recently listed at {CAMPUS_NAME}</h2>
                <p className="mt-1 text-ink-soft">Fresh finds from fellow students on campus.</p>
              </div>
              <Link to="/products" className="link hidden shrink-0 sm:block">
                See all →
              </Link>
            </div>

            {latest === null ? (
              <Spinner />
            ) : latest.length === 0 ? (
              <p className="text-ink-soft">No products yet — be the first to list one!</p>
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {featured && (
                  <Link
                    to={`/products/${featured._id}`}
                    className="group relative flex flex-col justify-end overflow-hidden rounded-3xl bg-espresso p-6 text-cream shadow-lift lg:col-span-1 lg:min-h-[420px]"
                  >
                    <div
                      className="absolute inset-0 bg-cover bg-center opacity-40 transition duration-300 group-hover:scale-105 group-hover:opacity-50"
                      style={{ backgroundImage: featured.images?.[0] ? `url(${featured.images[0]})` : undefined }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/40 to-transparent" />
                    <div className="relative">
                      <span className="chip bg-gold text-espresso">Featured</span>
                      <h3 className="mt-3 font-display text-2xl font-extrabold leading-tight">{featured.title}</h3>
                      <p className="mt-1 flex items-center gap-1 text-sm text-cream/75">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span>
                          {featured.location?.area ? `${featured.location.area}, ` : ''}
                          {featured.location?.city}
                        </span>
                      </p>
                      <p className="mt-3 text-xl font-extrabold text-gold">
                        {formatINR(featured.pricePerDay)}
                        <span className="text-sm font-medium text-cream/70"> /day</span>
                      </p>
                    </div>
                  </Link>
                )}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-2">
                  {rest.slice(0, 4).map((p) => (
                    <ProductCard key={p._id} product={p} />
                  ))}
                </div>
              </div>
            )}
            <Link to="/products" className="link mt-6 block text-center sm:hidden">
              See all products →
            </Link>
          </>
        )}
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-12">
        <h2 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">How {APP_NAME} works</h2>
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([n, title, text]) => (
            <div key={n} className="card">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-gold font-display text-base font-extrabold text-espresso">
                {n}
              </span>
              <h3 className="mt-3 text-lg font-bold text-ink">{title}</h3>
              <p className="mt-1 text-sm text-ink-soft">{text}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-6 rounded-3xl bg-espresso p-8 text-cream sm:flex-row sm:p-10">
          <div>
            <h3 className="font-display text-xl font-extrabold sm:text-2xl">Own something you rarely use?</h3>
            <p className="mt-1 text-cream/75">List it on {APP_NAME} and earn every time someone rents it.</p>
          </div>
          <Link to={user ? '/listings/new' : '/login'} className="btn btn-gold shrink-0">
            List a product
          </Link>
        </div>
      </section>
    </>
  );
}
