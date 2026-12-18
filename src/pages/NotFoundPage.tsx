import { Link } from "react-router-dom";

import { Card } from "../components/ui";

export function NotFoundPage() {
  return (
    <Card className="mx-auto max-w-lg p-8 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-bronze">404</p>
      <h1 className="mt-2 font-display text-2xl font-bold text-text">Page not found</h1>
      <p className="mt-2 text-sm text-muted">The page you opened doesn&apos;t exist or has moved.</p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-10 items-center rounded-md bg-ink px-4 text-sm font-medium text-white hover:bg-ink-soft"
      >
        Go to dashboard
      </Link>
    </Card>
  );
}
