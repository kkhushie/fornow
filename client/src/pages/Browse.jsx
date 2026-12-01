import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api, errorMessage } from '../api/client.js';
import ProductCard from '../components/ProductCard.jsx';
import { EmptyState, ErrorState, Pagination, Spinner } from '../components/ui.jsx';
import { CATEGORIES, SORTS, todayStr } from '../utils/format.js';
import { CAMPUS_NAME } from '../config/brand.js';

const FILTER_KEYS = ['q', 'category', 'area', 'minPrice', 'maxPrice', 'startDate', 'endDate', 'sort'];

const readForm = (params) => Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || '']));

export default function Browse() {
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState(() => readForm(params));
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [formError, setFormError] = useState('');
  const searchInputRef = useRef(null);

  const query = params.toString();

  // Keep the form in sync when the URL changes (back button, links).
  useEffect(() => {
    setForm(readForm(new URLSearchParams(query)));
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError('');
    const p = Object.fromEntries(new URLSearchParams(query));
    api
      .get('/products', { params: { ...p, limit: 12 } })
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [query, reload]);

  // Keyboard shortcut: "/" jumps straight into the search box, like most
  // search-heavy apps. useRef holds the DOM node without re-rendering the
  // page every time it's (re)focused.
  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const apply = (next = form) => {
    const p = new URLSearchParams();
    for (const key of FILTER_KEYS) if (next[key]) p.set(key, String(next[key]).trim());
    setParams(p);
    setShowFilters(false);
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (Boolean(form.startDate) !== Boolean(form.endDate)) {
      setFormError('Choose both a start and an end date to filter by availability.');
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setFormError('End date must be on or after the start date.');
      return;
    }
    if (form.minPrice && form.maxPrice && Number(form.minPrice) > Number(form.maxPrice)) {
      setFormError('Minimum price cannot be more than maximum price.');
      return;
    }
    setFormError('');
    apply();
  };

  const clear = () => setParams(new URLSearchParams());

  const changeSort = (e) => apply({ ...form, sort: e.target.value });
  const goToPage = (page) => {
    const p = new URLSearchParams(query);
    p.set('page', page);
    setParams(p);
  };

  const activeCount = FILTER_KEYS.filter((k) => k !== 'sort' && params.get(k)).length;

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-5 py-8 lg:grid-cols-[270px_1fr]">
      <aside className={`card h-fit lg:sticky lg:top-24 ${showFilters ? 'block' : 'hidden'} lg:block`}>
        <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
          <h3 className="text-lg font-bold text-ink">Filters</h3>
          <label className="block">
            <span className="field-label">Search</span>
            <input
              ref={searchInputRef}
              value={form.q}
              onChange={set('q')}
              placeholder="Product name or keyword (press / )"
              maxLength={100}
            />
          </label>
          <label className="block">
            <span className="field-label">Category</span>
            <select value={form.category} onChange={set('category')}>
              <option value="">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="field-label">Pickup spot at {CAMPUS_NAME}</span>
            <input value={form.area} onChange={set('area')} placeholder="e.g. HOR-Men, CEP, Cafeteria" maxLength={100} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="field-label">Min ₹/day</span>
              <input type="number" min="0" value={form.minPrice} onChange={set('minPrice')} />
            </label>
            <label className="block">
              <span className="field-label">Max ₹/day</span>
              <input type="number" min="0" value={form.maxPrice} onChange={set('maxPrice')} />
            </label>
          </div>
          <p className="field-label mb-0">Available between</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="field-hint">From</span>
              <input type="date" min={todayStr()} value={form.startDate} onChange={set('startDate')} />
            </label>
            <label className="block">
              <span className="field-hint">To</span>
              <input type="date" min={form.startDate || todayStr()} value={form.endDate} onChange={set('endDate')} />
            </label>
          </div>
          {formError && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">{formError}</p>}
          <button className="btn btn-primary btn-block" type="submit">
            Apply filters
          </button>
          {activeCount > 0 && (
            <button className="btn btn-ghost btn-block" type="button" onClick={clear}>
              Clear all
            </button>
          )}
        </form>
      </aside>

      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">Products at {CAMPUS_NAME}</h1>
            {data && (
              <p className="text-ink-soft">
                {data.total} result{data.total === 1 ? '' : 's'}
                {params.get('q') ? ` for “${params.get('q')}”` : ''}
                {params.get('area') ? ` near ${params.get('area')}` : ''}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button className="btn btn-outline btn-sm lg:hidden" onClick={() => setShowFilters((s) => !s)}>
              Filters{activeCount ? ` (${activeCount})` : ''}
            </button>
            <select aria-label="Sort" value={form.sort || 'newest'} onChange={changeSort} className="w-auto">
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />
        ) : !data ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <EmptyState icon={<Search className="h-10 w-10 text-ink-soft" />} title="No products match your search">
            Try a different keyword, campus pickup spot, or other dates.
          </EmptyState>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {data.items.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
            <Pagination page={data.page} pages={data.pages} onChange={goToPage} />
          </>
        )}
      </section>
    </div>
  );
}
