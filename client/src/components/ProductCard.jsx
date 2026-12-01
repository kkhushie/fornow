import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { ProductImage, Stars } from './ui.jsx';
import { formatINR, labelOf, CATEGORIES, CONDITIONS } from '../utils/format.js';

export default function ProductCard({ product }) {
  return (
    <Link
      to={`/products/${product._id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-cream-dim">
        <ProductImage
          src={product.images?.[0]}
          alt={product.title}
          className="h-full w-full transition duration-300 group-hover:scale-105"
        />
        <span className="chip absolute left-2.5 top-2.5 bg-white/90 text-ink shadow-soft">
          {labelOf(CATEGORIES, product.category)}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-0.5 p-4">
        <h3 className="line-clamp-2 font-semibold text-ink">{product.title}</h3>
        <p className="flex items-center gap-1 text-sm text-ink-soft">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>
            {product.location?.area ? `${product.location.area}, ` : ''}
            {product.location?.city}
          </span>
        </p>
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="font-display text-lg font-extrabold text-ink">
            {formatINR(product.pricePerDay)}
            <span className="text-sm font-medium text-ink-soft"> /day</span>
          </span>
          {product.ratingCount > 0 ? (
            <Stars value={product.ratingAvg} count={product.ratingCount} />
          ) : (
            <span className="text-sm text-ink-soft">{labelOf(CONDITIONS, product.condition)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
