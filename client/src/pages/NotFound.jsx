import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/ui.jsx';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <EmptyState
        icon={<Compass className="h-10 w-10" />}
        title="Page not found"
        action={
          <Link to="/" className="btn btn-primary">
            Go home
          </Link>
        }
      >
        The page you are looking for doesn't exist or has moved.
      </EmptyState>
    </div>
  );
}
