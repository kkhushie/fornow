import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, CreditCard, Mail, Phone, RotateCcw } from 'lucide-react';
import { api, errorMessage } from '../api/client.js';
import {
  Avatar,
  BackLink,
  ErrorState,
  Field,
  Modal,
  ProductImage,
  Spinner,
  StarInput,
  StatusBadge,
} from '../components/ui.jsx';
import {
  formatDate,
  formatDateTime,
  formatINR,
  labelOf,
  PAYMENT_METHODS,
  PAYMENT_STATUS_LABEL,
  STATUS_INFO,
  todayStr,
  toInputDate,
} from '../utils/format.js';

const CONDITION_LABEL = { good: 'Good — no damage', minor_damage: 'Minor damage', major_damage: 'Major damage' };

function PayModal({ booking, onClose, onDone }) {
  const [method, setMethod] = useState('upi');
  const [busy, setBusy] = useState(false);
  const pay = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/bookings/${booking._id}/pay`, { method });
      toast.success('Payment successful — your booking is confirmed!');
      onDone(res.data.booking);
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <Modal title="Complete payment" onClose={onClose}>
      <p className="text-ink">
        Amount payable: <strong className="font-display text-xl font-extrabold">{formatINR(booking.rentalTotal)}</strong>
      </p>
      <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label="Payment method">
        {PAYMENT_METHODS.map((m) => (
          <label
            key={m.value}
            className={`flex cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] px-3.5 py-2.5 transition ${
              method === m.value ? 'border-gold-dark bg-gold-soft' : 'border-line'
            }`}
          >
            <input type="radio" name="method" value={m.value} checked={method === m.value} onChange={() => setMethod(m.value)} />
            {m.label}
          </label>
        ))}
      </div>
      <p className="mt-3 rounded-xl bg-cream-dim p-3 text-sm text-ink-soft">
        Demo checkout: no real money is charged. Connect a gateway such as Razorpay or Stripe in
        <code className="mx-1 rounded bg-ink/10 px-1 py-0.5 text-xs">server/src/utils/payments.js</code> for live payments.
      </p>
      <div className="mt-4 flex justify-end gap-2.5">
        <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button className="btn btn-primary" onClick={pay} disabled={busy}>
          {busy ? 'Processing…' : `Pay ${formatINR(booking.rentalTotal)}`}
        </button>
      </div>
    </Modal>
  );
}

function NoteModal({ title, label, confirmText, danger, onClose, onSubmit }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await onSubmit(note.trim());
    if (!ok) setBusy(false);
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label={label}>
          <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="mt-2 flex justify-end gap-2.5">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Back
          </button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={busy}>
            {busy ? 'Please wait…' : confirmText}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ReturnModal({ booking, onClose, onDone }) {
  const [condition, setCondition] = useState('good');
  const [damageNotes, setDamageNotes] = useState('');
  const [deduction, setDeduction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const damaged = condition !== 'good';

  const submit = async (e) => {
    e.preventDefault();
    const amount = damaged ? Number(deduction || 0) : 0;
    if (!Number.isFinite(amount) || amount < 0) return setError('Enter a valid deduction amount');
    if (amount > booking.securityDeposit) {
      return setError(`Deduction cannot exceed the deposit of ${formatINR(booking.securityDeposit)}`);
    }
    if (damaged && !damageNotes.trim()) return setError('Please describe the damage');
    setBusy(true);
    try {
      const res = await api.patch(`/bookings/${booking._id}/return`, {
        condition,
        damageNotes: damaged ? damageNotes.trim() : '',
        depositDeduction: amount,
      });
      toast.success('Return recorded — rental completed');
      onDone(res.data.booking);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="Record return" onClose={onClose}>
      <form onSubmit={submit}>
        {error && <p className="mb-3 rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">{error}</p>}
        <Field label="Condition of the returned product">
          <select value={condition} onChange={(e) => setCondition(e.target.value)}>
            {Object.entries(CONDITION_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        {damaged && (
          <>
            <Field label="Damage report">
              <textarea
                rows={3}
                maxLength={1000}
                value={damageNotes}
                onChange={(e) => setDamageNotes(e.target.value)}
                placeholder="Describe what was damaged"
              />
            </Field>
            <Field label="Deduct from security deposit (₹)" hint={`Deposit held: ${formatINR(booking.securityDeposit)}`}>
              <input
                type="number"
                min="0"
                max={booking.securityDeposit}
                step="1"
                value={deduction}
                onChange={(e) => setDeduction(e.target.value)}
              />
            </Field>
          </>
        )}
        {booking.securityDeposit > 0 && (
          <p className="text-sm text-ink-soft">
            The renter will be refunded{' '}
            <strong className="text-ink">{formatINR(booking.securityDeposit - (damaged ? Number(deduction) || 0 : 0))}</strong> of
            their deposit.
          </p>
        )}
        <div className="mt-3 flex justify-end gap-2.5">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Back
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Complete rental'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ReviewForm({ booking, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return toast.error('Choose a rating from 1 to 5 stars');
    setBusy(true);
    try {
      await api.post('/reviews', { bookingId: booking._id, rating, comment: comment.trim() });
      toast.success('Thanks for your review!');
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <form className="card flex flex-col gap-3" onSubmit={submit}>
      <h3 className="text-lg font-bold text-ink">How was your rental?</h3>
      <StarInput value={rating} onChange={setRating} />
      <Field label="Review (optional)">
        <textarea
          rows={3}
          maxLength={1000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Tell other renters about the product and the owner"
        />
      </Field>
      <button className="btn btn-primary self-start" disabled={busy}>
        {busy ? 'Submitting…' : 'Submit review'}
      </button>
    </form>
  );
}

export default function BookingDetail() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true });
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api
      .get(`/bookings/${id}`)
      .then((res) => setState({ loading: false, ...res.data }))
      .catch((err) => setState({ loading: false, error: errorMessage(err) }));
  }, [id]);

  useEffect(() => {
    setState({ loading: true });
    load();
  }, [load]);

  const afterChange = () => {
    setModal(null);
    setBusy(false);
    load();
    window.dispatchEvent(new Event('fornow:notifications'));
  };

  const act = async (path, body = {}, successMsg) => {
    setBusy(true);
    try {
      await api.patch(`/bookings/${id}/${path}`, body);
      toast.success(successMsg);
      afterChange();
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(false);
      return false;
    }
  };

  if (state.loading) return <Spinner />;
  if (state.error) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-10">
        <ErrorState message={state.error} onRetry={load} />
      </div>
    );
  }

  const { booking, payments, role } = state;
  const isOwner = role === 'owner';
  const other = isOwner ? booking.renter : booking.owner;
  const title = booking.product?.title || booking.productSnapshot?.title || 'Deleted listing';
  const status = booking.displayStatus;
  const showContact = ['confirmed', 'active', 'completed'].includes(booking.status);
  const canHandover = toInputDate(booking.startDate) <= todayStr();
  const info = STATUS_INFO[status];

  const actions = [];
  if (isOwner) {
    if (booking.status === 'pending') {
      actions.push(
        <button key="approve" className="btn btn-primary" disabled={busy} onClick={() => setModal('approve')}>
          Approve request
        </button>,
        <button key="reject" className="btn btn-danger-ghost" disabled={busy} onClick={() => setModal('reject')}>
          Reject
        </button>
      );
    }
    if (booking.status === 'confirmed') {
      actions.push(
        <button
          key="handover"
          className="btn btn-primary"
          disabled={busy || !canHandover}
          title={canHandover ? '' : `Available from ${formatDate(booking.startDate)}`}
          onClick={() => act('handover', {}, 'Rental started')}
        >
          Mark as handed over
        </button>
      );
    }
    if (booking.status === 'active') {
      actions.push(
        <button key="return" className="btn btn-primary" disabled={busy} onClick={() => setModal('return')}>
          Record return
        </button>
      );
    }
    if (['approved', 'confirmed'].includes(booking.status)) {
      actions.push(
        <button key="cancel" className="btn btn-danger-ghost" disabled={busy} onClick={() => setModal('cancel')}>
          Cancel booking
        </button>
      );
    }
  } else {
    if (booking.status === 'approved') {
      actions.push(
        <button key="pay" className="btn btn-gold" disabled={busy} onClick={() => setModal('pay')}>
          Pay {formatINR(booking.rentalTotal)} to confirm
        </button>
      );
    }
    if (['pending', 'approved', 'confirmed'].includes(booking.status)) {
      actions.push(
        <button key="cancel" className="btn btn-danger-ghost" disabled={busy} onClick={() => setModal('cancel')}>
          {booking.status === 'pending' ? 'Cancel request' : 'Cancel booking'}
        </button>
      );
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-8">
      <BackLink to={isOwner ? '/dashboard/requests' : '/dashboard'}>Back to dashboard</BackLink>

      <div className="card flex flex-col gap-4 sm:flex-row">
        <ProductImage
          src={booking.product?.images?.[0] || booking.productSnapshot?.image}
          alt={title}
          className="h-28 w-full shrink-0 rounded-xl sm:w-28"
        />
        <div className="flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-sm text-ink-soft">
                {['pending', 'approved', 'rejected'].includes(booking.status) ? 'Rental request' : 'Booking'}
                {isOwner ? ' for your product' : ''}
              </p>
              <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">
                {booking.product ? (
                  <Link to={`/products/${booking.product._id}`} className="hover:text-gold-dark">
                    {title}
                  </Link>
                ) : (
                  title
                )}
              </h1>
            </div>
            <StatusBadge status={status} />
          </div>
          {info && <p className="mt-1 text-ink-soft">{info.hint}</p>}
          {status === 'overdue' && (
            <p className="mt-2 rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
              This product was due back on {formatDate(booking.endDate)}.
              {isOwner ? ' Contact the renter to arrange the return.' : ' Please return it as soon as possible.'}
            </p>
          )}
          {booking.status === 'confirmed' && !canHandover && (
            <p className="mt-2 rounded-xl bg-cream-dim px-3 py-2 text-sm text-ink-soft">
              Pickup on {formatDate(booking.startDate)}.
            </p>
          )}
          {actions.length > 0 && <div className="mt-3 flex flex-wrap gap-2.5">{actions}</div>}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <section className="card">
            <h2 className="mb-3 text-lg font-bold text-ink">Rental period</h2>
            <div className="flex items-center gap-4">
              <div>
                <span className="block text-sm text-ink-soft">Start</span>
                <strong className="text-ink">{formatDate(booking.startDate, { weekday: 'short' })}</strong>
              </div>
              <span className="text-ink-soft" aria-hidden>
                →
              </span>
              <div>
                <span className="block text-sm text-ink-soft">End (return by)</span>
                <strong className="text-ink">{formatDate(booking.endDate, { weekday: 'short' })}</strong>
              </div>
              <div>
                <span className="block text-sm text-ink-soft">Duration</span>
                <strong className="text-ink">
                  {booking.days} day{booking.days > 1 ? 's' : ''}
                </strong>
              </div>
            </div>
            {booking.message && (
              <div className="mt-3 rounded-xl bg-cream-dim p-3">
                <span className="block text-sm text-ink-soft">Message from renter</span>
                <p className="pre-line text-ink">{booking.message}</p>
              </div>
            )}
            {booking.ownerNote && (
              <div className="mt-3 rounded-xl bg-cream-dim p-3">
                <span className="block text-sm text-ink-soft">Note from owner</span>
                <p className="pre-line text-ink">{booking.ownerNote}</p>
              </div>
            )}
            {booking.cancelReason && (
              <div className="mt-3 rounded-xl bg-cream-dim p-3">
                <span className="block text-sm text-ink-soft">Cancellation reason</span>
                <p className="pre-line text-ink">{booking.cancelReason}</p>
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="mb-3 text-lg font-bold text-ink">Price</h2>
            <dl className="flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-soft">
                  {formatINR(booking.pricePerDay)} × {booking.days} day{booking.days > 1 ? 's' : ''}
                </dt>
                <dd className="font-medium text-ink">{formatINR(booking.rentalPrice)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">Service fee</dt>
                <dd className="font-medium text-ink">{formatINR(booking.serviceFee)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">Security deposit (refundable)</dt>
                <dd className="font-medium text-ink">{formatINR(booking.securityDeposit)}</dd>
              </div>
              <div className="mt-1 flex justify-between border-t border-line pt-1.5 font-bold text-ink">
                <dt>Rental total</dt>
                <dd>{formatINR(booking.rentalTotal)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm">
              Payment status: <strong className="text-ink">{PAYMENT_STATUS_LABEL[booking.paymentStatus]}</strong>
            </p>
            {payments.length > 0 && (
              <ul className="mt-2 flex flex-col gap-2 border-t border-line pt-2">
                {payments.map((p) => (
                  <li key={p._id} className="flex items-start justify-between text-sm">
                    <span>
                      <span className="inline-flex items-center gap-1 font-medium text-ink">
                        {p.type === 'refund' ? (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Refund
                          </>
                        ) : (
                          <>
                            <CreditCard className="h-3.5 w-3.5" aria-hidden /> Payment
                          </>
                        )}
                      </span>{' '}
                      · {labelOf(PAYMENT_METHODS, p.method)} · <span className="text-ink-soft">{p.transactionId}</span>
                      {p.note && <div className="text-ink-soft">{p.note}</div>}
                    </span>
                    <strong className={p.type === 'refund' ? 'text-success' : 'text-ink'}>
                      {p.type === 'refund' ? '+' : ''}
                      {formatINR(p.amount)}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {booking.returnInfo?.returnedAt && (
            <section className="card">
              <h2 className="mb-3 text-lg font-bold text-ink">Return</h2>
              <ul className="flex flex-col gap-2 text-sm">
                <li className="flex justify-between">
                  <span className="text-ink-soft">Returned on</span>
                  <strong className="text-ink">{formatDateTime(booking.returnInfo.returnedAt)}</strong>
                </li>
                <li className="flex justify-between">
                  <span className="text-ink-soft">Condition</span>
                  <strong className="text-ink">{CONDITION_LABEL[booking.returnInfo.condition]}</strong>
                </li>
                {booking.returnInfo.lateDays > 0 && (
                  <li className="flex justify-between">
                    <span className="text-ink-soft">Returned late by</span>
                    <strong className="text-ink">{booking.returnInfo.lateDays} day(s)</strong>
                  </li>
                )}
                {booking.returnInfo.depositDeduction > 0 && (
                  <li className="flex justify-between">
                    <span className="text-ink-soft">Deducted from deposit</span>
                    <strong className="text-ink">{formatINR(booking.returnInfo.depositDeduction)}</strong>
                  </li>
                )}
              </ul>
              {booking.returnInfo.damageNotes && (
                <div className="mt-3 rounded-xl bg-cream-dim p-3">
                  <span className="block text-sm text-ink-soft">Damage report</span>
                  <p className="pre-line text-ink">{booking.returnInfo.damageNotes}</p>
                </div>
              )}
            </section>
          )}

          {!isOwner && booking.status === 'completed' && !booking.reviewed && booking.product && (
            <ReviewForm booking={booking} onDone={afterChange} />
          )}
          {!isOwner && booking.reviewed && (
            <p className="inline-flex items-center gap-1.5 text-ink-soft">
              <Check className="h-4 w-4 text-success" aria-hidden /> You reviewed this rental.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <section className="card">
            <h2 className="mb-3 text-lg font-bold text-ink">{isOwner ? 'Renter' : 'Owner'}</h2>
            {other ? (
              <div className="flex gap-3.5">
                <Avatar user={other} size={48} />
                <div>
                  <Link to={`/users/${other._id}`} className="font-bold text-ink hover:text-gold-dark">
                    {other.name}
                  </Link>
                  {other.city && <p className="text-sm text-ink-soft">{other.city}</p>}
                  {showContact ? (
                    <div className="mt-1 flex flex-col gap-1 text-sm text-ink">
                      {other.phone && (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden />
                          <a href={`tel:${other.phone}`} className="link">
                            {other.phone}
                          </a>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden />
                        <a href={`mailto:${other.email}`} className="link">
                          {other.email}
                        </a>
                      </span>
                    </div>
                  ) : (
                    <p className="text-sm text-ink-soft">Contact details are shared once the booking is confirmed.</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-ink-soft">This account no longer exists.</p>
            )}
          </section>

          <section className="card">
            <h2 className="mb-3 text-lg font-bold text-ink">Timeline</h2>
            <ol className="flex flex-col gap-3.5">
              {booking.timeline
                .slice()
                .reverse()
                .map((t, i) => (
                  <li key={`${t.status}-${t.at}-${i}`} className="flex items-start gap-3">
                    <StatusBadge status={t.status} />
                    <div>
                      <p className="text-sm text-ink">{t.note}</p>
                      <p className="text-sm text-ink-soft">{formatDateTime(t.at)}</p>
                    </div>
                  </li>
                ))}
            </ol>
          </section>
        </div>
      </div>

      {modal === 'pay' && <PayModal booking={booking} onClose={() => setModal(null)} onDone={afterChange} />}
      {modal === 'return' && <ReturnModal booking={booking} onClose={() => setModal(null)} onDone={afterChange} />}
      {modal === 'approve' && (
        <NoteModal
          title="Approve this request?"
          label="Note for the renter (optional) — e.g. pickup time and place"
          confirmText="Approve"
          onClose={() => setModal(null)}
          onSubmit={(note) => act('approve', { note }, 'Request approved. The renter will be asked to pay.')}
        />
      )}
      {modal === 'reject' && (
        <NoteModal
          title="Reject this request?"
          label="Reason (optional)"
          confirmText="Reject request"
          danger
          onClose={() => setModal(null)}
          onSubmit={(note) => act('reject', { note }, 'Request rejected')}
        />
      )}
      {modal === 'cancel' && (
        <NoteModal
          title="Cancel this booking?"
          label={
            booking.status === 'confirmed'
              ? 'Reason (optional). The renter will receive a full refund.'
              : 'Reason (optional)'
          }
          confirmText="Yes, cancel"
          danger
          onClose={() => setModal(null)}
          onSubmit={(reason) => act('cancel', { reason }, 'Booking cancelled')}
        />
      )}
    </div>
  );
}
