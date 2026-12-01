import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BadgeCheck, Tag } from 'lucide-react';
import { api, errorMessage } from '../api/client.js';
import ProductCard from '../components/ProductCard.jsx';
import { Avatar, EmptyState, ErrorState, Spinner } from '../components/ui.jsx';
import { formatDate } from '../utils/format.js';

export default function PublicProfile() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true });
    api
      .get(`/users/${id}`)
      .then((res) => !cancelled && setState({ loading: false, ...res.data }))
      .catch((err) => !cancelled && setState({ loading: false, error: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (state.loading) return <Spinner />;
  if (state.error) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-10">
        <ErrorState message={state.error} />
      </div>
    );
  }
  const { user, listings } = state;
  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <div className="card mb-8 flex items-center gap-5">
        <Avatar user={user} size={84} />
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            <span>{user.name}</span>
            {user.isVerified && <BadgeCheck className="h-6 w-6 text-gold-dark" title="Verified campus user" />}
          </h1>
          <p className="text-ink-soft">
            {user.city && `${user.city} · `}Member since {formatDate(user.createdAt, { day: undefined })}
          </p>
          {user.bio && <p className="pre-line mt-2 text-ink">{user.bio}</p>}
        </div>
      </div>
      <h2 className="mb-4 font-display text-xl font-extrabold text-ink">Listings</h2>
      {listings.length === 0 ? (
        <EmptyState icon={<Tag className="h-10 w-10" />} title="No active listings" />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {listings.map((p) => (
            <ProductCard key={p._id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
