import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";

import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { ErrorState, FullPageSpinner } from "../../components/states";
import { Card } from "../../components/ui";
import { useAuth } from "./AuthContext";

/** Renders child routes only for a signed-in user. */
export function RequireAuth() {
  const { status, retry } = useAuth();
  const location = useLocation();

  if (status === "loading") return <FullPageSpinner />;
  if (status === "unavailable") {
    return (
      <div className="grid min-h-dvh place-items-center bg-paper p-6">
        <div className="w-full max-w-md">
          <ErrorState
            title="Can't reach the shop server"
            message="Check your internet connection. If it keeps happening, the server may be down."
            onRetry={retry}
          />
        </div>
      </div>
    );
  }
  if (status === "anonymous") return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** UI-level gate. The API independently refuses unauthorised requests. */
export function RequireCapability({ capability, children }: { capability: string; children: ReactNode }) {
  const { can } = useAuth();
  if (!can(capability)) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <span className="mx-auto mb-4 grid size-11 place-items-center rounded-lg bg-sage text-ink">
          <Icon name="shield" className="size-5" />
        </span>
        <h1 className="font-display text-xl font-bold text-text">You don&apos;t have access to this page</h1>
        <p className="mt-1.5 text-sm text-muted">Ask the shop owner if you need access to this section.</p>
        <Button className="mt-5" onClick={() => window.history.back()} variant="secondary">
          Go back
        </Button>
      </Card>
    );
  }
  return <>{children}</>;
}
