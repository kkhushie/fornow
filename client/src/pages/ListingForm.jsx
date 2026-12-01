import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, X } from 'lucide-react';
import { api, errorMessage, imageUrl } from '../api/client.js';
import { BackLink, ErrorState, Field, Spinner } from '../components/ui.jsx';
import LocationMap from '../components/LocationMap.jsx';
import { CAMPUS_NAME } from '../config/brand.js';
import { CATEGORIES, CONDITIONS, toInputDate } from '../utils/format.js';

const MAX_IMAGES = 6;
const MAX_SIZE = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Order mirrors the form's visual top-to-bottom layout, so jumping to the
// first invalid field always means scrolling down, never back up.
const FIELD_ORDER = [
  'title',
  'category',
  'condition',
  'description',
  'pricePerDay',
  'securityDeposit',
  'minDays',
  'maxDays',
  'area',
  'availableFrom',
  'availableTo',
];

const empty = () => ({
  title: '',
  description: '',
  category: '',
  condition: 'good',
  pricePerDay: '',
  securityDeposit: '',
  city: CAMPUS_NAME,
  area: '',
  minDays: '1',
  maxDays: '30',
  availableFrom: '',
  availableTo: '',
  status: 'active',
});

function validate(f) {
  const e = {};
  if (f.title.trim().length < 3) e.title = 'Title must be at least 3 characters';
  if (f.description.trim().length < 10) e.description = 'Description must be at least 10 characters';
  if (!f.category) e.category = 'Choose a category';
  const price = Number(f.pricePerDay);
  if (!f.pricePerDay || !Number.isFinite(price) || price < 1) e.pricePerDay = 'Enter a price of at least ₹1';
  if (f.securityDeposit && (!Number.isFinite(Number(f.securityDeposit)) || Number(f.securityDeposit) < 0)) {
    e.securityDeposit = 'Deposit cannot be negative';
  }
  const min = Number(f.minDays);
  const max = Number(f.maxDays);
  if (!Number.isInteger(min) || min < 1 || min > 365) e.minDays = 'Between 1 and 365';
  if (!Number.isInteger(max) || max < 1 || max > 365) e.maxDays = 'Between 1 and 365';
  if (!e.minDays && !e.maxDays && min > max) e.maxDays = 'Must be at least the minimum';
  if (f.availableFrom && f.availableTo && f.availableFrom > f.availableTo) {
    e.availableTo = 'Must be on or after "available from"';
  }
  return e;
}

export default function ListingForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [existing, setExisting] = useState([]); // image URLs already saved
  const [files, setFiles] = useState([]); // new File objects
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);

  // Maps field name -> DOM node, so a failed validation can scroll straight
  // to the first problem instead of leaving the user to hunt for it.
  const fieldRefs = useRef({});
  const registerRef = (key) => (el) => {
    fieldRefs.current[key] = el;
  };

  useEffect(() => {
    if (!isEdit) {
      setForm(empty());
      setExisting([]);
      setFiles([]);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    api
      .get(`/products/${id}`)
      .then(({ data }) => {
        if (cancelled) return;
        if (!data.isOwner) {
          setLoadError('You can only edit your own listings.');
          return;
        }
        const p = data.product;
        setForm({
          title: p.title,
          description: p.description,
          category: p.category,
          condition: p.condition,
          pricePerDay: String(p.pricePerDay),
          securityDeposit: p.securityDeposit ? String(p.securityDeposit) : '',
          city: CAMPUS_NAME,
          area: p.location.area || '',
          minDays: String(p.minDays),
          maxDays: String(p.maxDays),
          availableFrom: toInputDate(p.availableFrom),
          availableTo: toInputDate(p.availableTo),
          status: p.status,
        });
        setExisting(p.images || []);
      })
      .catch((err) => !cancelled && setLoadError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  const previews = useMemo(() => files.map((f) => ({ file: f, url: URL.createObjectURL(f) })), [files]);
  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [previews]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const addFiles = (e) => {
    const chosen = Array.from(e.target.files || []);
    e.target.value = '';
    const room = MAX_IMAGES - existing.length - files.length;
    const valid = [];
    for (const file of chosen) {
      if (!TYPES.includes(file.type)) {
        toast.error(`${file.name}: only JPG, PNG or WEBP images`);
      } else if (file.size > MAX_SIZE) {
        toast.error(`${file.name}: must be 5 MB or smaller`);
      } else {
        valid.push(file);
      }
    }
    if (valid.length > room) toast.error(`You can add ${Math.max(room, 0)} more image(s)`);
    setFiles((prev) => [...prev, ...valid.slice(0, Math.max(room, 0))]);
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error('Please fix the highlighted fields');
      const firstKey = FIELD_ORDER.find((k) => errs[k]);
      const node = firstKey && fieldRefs.current[firstKey];
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        node.focus();
      }
      return;
    }
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, typeof v === 'string' ? v.trim() : v));
    if (isEdit) fd.append('keepImages', JSON.stringify(existing));
    files.forEach((f) => fd.append('images', f));

    setBusy(true);
    try {
      const res = isEdit ? await api.put(`/products/${id}`, fd) : await api.post('/products', fd);
      toast.success(isEdit ? 'Listing updated' : 'Your product is listed!');
      navigate(`/products/${res.data.product._id}`);
    } catch (err) {
      const details = err?.response?.data?.details;
      if (Array.isArray(details)) setErrors(Object.fromEntries(details.map((d) => [d.field, d.message])));
      toast.error(errorMessage(err));
      setBusy(false);
    }
  };

  if (loading) return <Spinner />;
  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-10">
        <ErrorState message={loadError} />
      </div>
    );
  }

  const imageCount = existing.length + files.length;

  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <BackLink to={isEdit ? `/products/${id}` : '/dashboard/listings'}>Back</BackLink>
      <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">
        {isEdit ? 'Edit listing' : 'List a product for rent'}
      </h1>
      <p className="mb-6 mt-1 text-ink-soft">Clear photos and an honest description help renters decide faster.</p>

      <form className="card flex flex-col gap-3.5" onSubmit={submit} noValidate>
        <h2 className="text-lg font-bold text-ink">Product</h2>
        <Field label="Title" error={errors.title}>
          <input
            ref={registerRef('title')}
            value={form.title}
            onChange={set('title')}
            maxLength={100}
            placeholder="e.g. Canon EOS 200D DSLR with 18-55mm lens"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category" error={errors.category}>
            <select ref={registerRef('category')} value={form.category} onChange={set('category')}>
              <option value="">Choose…</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Condition" error={errors.condition}>
            <select ref={registerRef('condition')} value={form.condition} onChange={set('condition')}>
              {CONDITIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Description" error={errors.description} hint="Features, what's included, usage tips">
          <textarea ref={registerRef('description')} rows={5} value={form.description} onChange={set('description')} maxLength={3000} />
        </Field>

        <h2 className="mt-2 text-lg font-bold text-ink">Photos</h2>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {existing.map((url) => (
            <div key={url} className="relative aspect-square overflow-hidden rounded-xl bg-cream-dim">
              <img className="h-full w-full object-cover" src={imageUrl(url)} alt="" />
              <button
                type="button"
                className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-ink/70 p-0 text-cream"
                onClick={() => setExisting((list) => list.filter((u) => u !== url))}
                aria-label="Remove image"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {previews.map((p, i) => (
            <div key={p.url} className="relative aspect-square overflow-hidden rounded-xl bg-cream-dim">
              <img className="h-full w-full object-cover" src={p.url} alt="" />
              <span className="absolute left-1.5 top-1.5 rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-espresso">
                New
              </span>
              <button
                type="button"
                className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-ink/70 p-0 text-cream"
                onClick={() => setFiles((list) => list.filter((_, j) => j !== i))}
                aria-label="Remove image"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {imageCount < MAX_IMAGES && (
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-ink-soft hover:border-gold">
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={addFiles} hidden />
              <Plus className="h-6 w-6" />
              <span className="text-xs">Add photos</span>
            </label>
          )}
        </div>
        <p className="field-hint">
          Up to {MAX_IMAGES} images, JPG/PNG/WEBP, max 5 MB each. {imageCount}/{MAX_IMAGES} used.
        </p>

        <h2 className="mt-2 text-lg font-bold text-ink">Pricing</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Rental price per day (₹)" error={errors.pricePerDay}>
            <input ref={registerRef('pricePerDay')} type="number" min="1" step="1" value={form.pricePerDay} onChange={set('pricePerDay')} />
          </Field>
          <Field label="Security deposit (₹)" error={errors.securityDeposit} hint="Refunded after a safe return">
            <input
              ref={registerRef('securityDeposit')}
              type="number"
              min="0"
              step="1"
              value={form.securityDeposit}
              onChange={set('securityDeposit')}
              placeholder="0"
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Minimum days" error={errors.minDays}>
            <input ref={registerRef('minDays')} type="number" min="1" max="365" step="1" value={form.minDays} onChange={set('minDays')} />
          </Field>
          <Field label="Maximum days" error={errors.maxDays}>
            <input ref={registerRef('maxDays')} type="number" min="1" max="365" step="1" value={form.maxDays} onChange={set('maxDays')} />
          </Field>
        </div>

        <h2 className="mt-2 text-lg font-bold text-ink">Location & availability</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Campus">
            <input value={CAMPUS_NAME} disabled className="cursor-not-allowed opacity-75" />
          </Field>
          <Field label="Campus pickup spot (optional)" error={errors.area}>
            <input
              ref={registerRef('area')}
              value={form.area}
              onChange={set('area')}
              maxLength={100}
              placeholder="e.g. HOR-Men, Cafeteria, CEP"
            />
          </Field>
        </div>
        <div className="-mt-1.5">
          <LocationMap area={form.area} title={form.title || 'Your listing'} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Available from (optional)" error={errors.availableFrom}>
            <input ref={registerRef('availableFrom')} type="date" value={form.availableFrom} onChange={set('availableFrom')} />
          </Field>
          <Field label="Available until (optional)" error={errors.availableTo}>
            <input
              ref={registerRef('availableTo')}
              type="date"
              min={form.availableFrom || undefined}
              value={form.availableTo}
              onChange={set('availableTo')}
            />
          </Field>
        </div>
        <Field label="Listing status">
          <select value={form.status} onChange={set('status')}>
            <option value="active">Active — visible and rentable</option>
            <option value="unavailable">Unavailable — visible, not rentable</option>
            <option value="inactive">Inactive — hidden</option>
          </select>
        </Field>

        <div className="mt-2 flex gap-2.5">
          <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Publish listing'}
          </button>
        </div>
      </form>
    </div>
  );
}
