import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="py-24 text-center">
      <h1 className="text-4xl font-bold">Page not found</h1>
      <p className="mt-3 text-ink-soft">That page doesn't exist.</p>
      <Link to="/" className="btn-primary mt-6">
        Back to practice tests
      </Link>
    </div>
  );
}
