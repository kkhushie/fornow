import {
  Armchair,
  Backpack,
  Bike,
  BookOpen,
  Camera,
  Car,
  Package,
  PartyPopper,
  Plug,
  Wrench,
} from 'lucide-react';

export const CATEGORIES = [
  { value: 'electronics', label: 'Electronics', icon: Plug },
  { value: 'cameras', label: 'Cameras', icon: Camera },
  { value: 'furniture', label: 'Furniture', icon: Armchair },
  { value: 'tools', label: 'Tools', icon: Wrench },
  { value: 'sports', label: 'Sports', icon: Bike },
  { value: 'vehicles', label: 'Vehicles', icon: Car },
  { value: 'events', label: 'Events', icon: PartyPopper },
  { value: 'travel', label: 'Travel', icon: Backpack },
  { value: 'books', label: 'Books', icon: BookOpen },
  { value: 'other', label: 'Other', icon: Package },
];

export const CONDITIONS = [
  { value: 'new', label: 'New' },
  { value: 'like_new', label: 'Like new' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
];

export const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
];

export const PAYMENT_METHODS = [
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Debit / Credit card' },
  { value: 'netbanking', label: 'Net banking' },
  { value: 'wallet', label: 'Wallet' },
];

export const STATUS_INFO = {
  pending: { label: 'Pending', tone: 'amber', hint: 'Waiting for the owner to respond' },
  approved: { label: 'Approved', tone: 'blue', hint: 'Owner accepted — payment needed to confirm' },
  rejected: { label: 'Rejected', tone: 'grey', hint: 'The owner declined this request' },
  confirmed: { label: 'Confirmed', tone: 'green', hint: 'Paid and booked' },
  active: { label: 'Active', tone: 'teal', hint: 'Rental in progress' },
  overdue: { label: 'Overdue', tone: 'red', hint: 'Not returned by the agreed date' },
  completed: { label: 'Completed', tone: 'dark', hint: 'Returned and closed' },
  cancelled: { label: 'Cancelled', tone: 'grey', hint: 'This booking was cancelled' },
};

export const PAYMENT_STATUS_LABEL = {
  unpaid: 'Unpaid',
  successful: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
  partially_refunded: 'Deposit refunded',
};

export const labelOf = (list, value) => list.find((i) => i.value === value)?.label || value;

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
export const formatINR = (n) => inr.format(Number(n) || 0);

/** Formats an ISO date (rental dates are stored as UTC midnight). */
export const formatDate = (value, opts = {}) => {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
    ...opts,
  });
};

export const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

export const timeAgo = (value) => {
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDateTime(value);
};

/** Local calendar date as YYYY-MM-DD (for <input type="date">). */
export const todayStr = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const toInputDate = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

export const daysBetween = (start, end) => {
  if (!start || !end) return 0;
  const ms = new Date(`${end}T00:00:00Z`) - new Date(`${start}T00:00:00Z`);
  return Math.round(ms / 86400000) + 1;
};
