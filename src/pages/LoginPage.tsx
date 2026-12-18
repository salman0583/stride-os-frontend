import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";

import { BrandMark } from "../components/BrandMark";
import { Button } from "../components/Button";
import { Icon } from "../components/Icon";
import { Banner, INPUT_CLASS } from "../components/ui";
import { useAuth } from "../modules/auth/AuthContext";
import { ApiError } from "../services/http";

function messageFor(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === "invalid_credentials") return "That username or password isn't right. Check both and try again.";
    if (err.code === "throttled") {
      const wait = (err.details as { retry_after_seconds?: number } | null)?.retry_after_seconds;
      return wait
        ? `Too many attempts. Wait ${wait} seconds, then try again.`
        : "Too many attempts. Wait a minute, then try again.";
    }
    return err.message;
  }
  return "Something went wrong. Please try again.";
}

const PILLARS = [
  { label: "Size & Colour Precision", detail: "Variant-level stock & SKU tracking" },
  { label: "Moving Weighted Average", detail: "Auditable landed-cost valuation" },
  { label: "Role-Based Control", detail: "Owner & staff permissions with audit trail" },
];

export function LoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const destination = (location.state as { from?: string } | null)?.from ?? "/";
  if (status === "authenticated") return <Navigate to={destination} replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(messageFor(err));
      setPassword("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Left Brand Panel */}
      <section className="relative overflow-hidden bg-ink-soft px-6 py-7 text-ink-text sm:px-10 lg:flex lg:flex-col lg:justify-between lg:px-14 lg:py-12">
        {/* Subtle geometric retail line pattern */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 600"
          fill="none"
          className="pointer-events-none absolute -right-24 -bottom-24 size-[420px] opacity-15"
        >
          <path d="M80 480L220 200H320L180 480H80Z" stroke="#E6EEE8" strokeWidth="2" />
          <path d="M240 480L380 200H480L340 480H240Z" stroke="#B58B55" strokeWidth="2" />
          <circle cx="440" cy="140" r="88" stroke="#E6EEE8" strokeWidth="1.5" strokeDasharray="6 6" />
        </svg>

        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark className="size-10 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-xl font-extrabold tracking-tight text-white">STRIDE</span>
                <span className="rounded bg-bronze/25 px-1.5 py-0.5 font-display text-[11px] font-bold tracking-wider text-bronze">
                  OS
                </span>
              </div>
              <p className="text-xs font-medium text-ink-text/80">Every Step. Every Stock. Every Sale.</p>
            </div>
          </div>
        </div>

        <div className="relative my-8 hidden lg:my-0 lg:block">
          <p className="inline-flex items-center gap-2 rounded-full border border-ink-line bg-ink/40 px-3 py-1 text-xs font-medium text-bronze">
            Footwear Retail Operations
          </p>
          <h1 className="mt-4 max-w-md font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-white">
            Every Step.
            <br />
            Every Stock.
            <br />
            Every Sale.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-text/85">
            Structured purchasing, variant-level inventory, and auditable stock valuation built specifically for modern footwear retail.
          </p>

          <dl className="mt-8 grid max-w-md gap-3">
            {PILLARS.map((item) => (
              <div
                key={item.label}
                className="flex items-start gap-3 rounded-lg border border-ink-line/80 bg-ink/35 px-4 py-3"
              >
                <span className="mt-1 size-2 shrink-0 rounded-full bg-bronze" />
                <div>
                  <dt className="font-display text-xs font-semibold text-white">{item.label}</dt>
                  <dd className="text-xs text-ink-text/75">{item.detail}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <p className="relative hidden text-xs text-ink-text/60 lg:block">
          STRIDE OS · Single-Store Footwear Management Platform
        </p>
      </section>

      {/* Right Sign-in Card */}
      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md rounded-lg border border-line bg-card p-6 shadow-sm sm:p-8">
          <form onSubmit={onSubmit} noValidate>
            <h2 className="font-display text-2xl font-bold tracking-tight text-text">Sign in</h2>
            <p className="mt-1 text-sm text-muted">
              Enter your assigned account credentials to access STRIDE OS.
            </p>

            {error && (
              <div className="mt-5">
                <Banner variant="error">{error}</Banner>
              </div>
            )}

            <div className="mt-6 space-y-4">
              <div>
                <label htmlFor="username" className="block text-sm font-medium text-text">
                  Username
                </label>
                <input
                  id="username"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  className={`mt-1.5 ${INPUT_CLASS}`}
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-text">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={`${INPUT_CLASS} pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted hover:text-text"
                  >
                    <Icon name={showPassword ? "eyeOff" : "eye"} className="size-4" />
                  </button>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              loading={submitting}
              disabled={!username.trim() || !password}
              className="mt-6 w-full"
            >
              {submitting ? "Signing in" : "Sign in"}
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
