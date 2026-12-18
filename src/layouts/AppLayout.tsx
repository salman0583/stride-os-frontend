import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { NAV_GROUPS, NAV_ITEMS } from "../app/navigation";
import { BrandLockup } from "../components/BrandMark";
import { Icon } from "../components/Icon";
import { Badge } from "../components/ui";
import { useAuth } from "../modules/auth/AuthContext";

function resolveBreadcrumb(pathname: string): {
  group: string;
  parent?: { label: string; to: string };
  subTitle?: string;
} {
  if (pathname === "/purchases/new") {
    return { group: "Purchasing", parent: { label: "Purchases", to: "/purchases" }, subTitle: "Create" };
  }
  if (/^\/purchases\/[^/]+\/edit$/.test(pathname)) {
    return { group: "Purchasing", parent: { label: "Purchases", to: "/purchases" }, subTitle: "Edit Draft" };
  }
  if (/^\/purchases\/[^/]+\/receive$/.test(pathname)) {
    return { group: "Purchasing", parent: { label: "Purchases", to: "/purchases" }, subTitle: "Receive Stock" };
  }
  if (
    pathname === "/inventory/opening-stock" ||
    pathname === "/inventory/ledger" ||
    pathname === "/inventory/valuation"
  ) {
    return { group: "Inventory" };
  }

  const match = NAV_ITEMS.find((i) => (i.path === "/" ? pathname === "/" : pathname.startsWith(i.path)));
  return match ? { group: match.group } : { group: "STRIDE OS" };
}

function Sidebar({
  collapsed = false,
  onNavigate,
  onCloseMobile,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
  onCloseMobile?: () => void;
}) {
  const { can } = useAuth();
  const visibleItems = NAV_ITEMS.filter((item) => can(item.capability));

  return (
    <nav aria-label="Main" className="flex h-full flex-col bg-ink-soft text-ink-text">
      <div
        className={`flex min-h-13 items-center border-b border-ink-line/60 ${
          collapsed ? "justify-center px-2 py-2" : "justify-between px-4 py-2"
        }`}
      >
        <Link to="/" onClick={onNavigate} className="min-w-0">
          <BrandLockup compact={collapsed} dark />
        </Link>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation drawer"
            className="grid size-8 place-items-center rounded-md text-ink-text/80 hover:bg-ink/60 hover:text-white lg:hidden"
          >
            <Icon name="close" className="size-4" />
          </button>
        )}
      </div>

      <div className={`flex-1 overflow-y-auto ${collapsed ? "space-y-2 px-2.5 py-2.5" : "space-y-4 px-3 py-3"}`}>
        {NAV_GROUPS.map((group, groupIdx) => {
          const groupItems = visibleItems.filter((item) => item.group === group);
          if (groupItems.length === 0) return null;
          return (
            <div
              key={group}
              className={collapsed && groupIdx > 0 ? "border-t border-ink-line/35 pt-2" : ""}
            >
              {!collapsed && (
                <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-ink-text/55">
                  {group}
                </div>
              )}
              <ul className="space-y-0.5">
                {groupItems.map((item) => (
                  <li key={item.key}>
                    <NavLink
                      to={item.path}
                      end={item.path === "/"}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `relative flex min-h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors ${
                          collapsed ? "justify-center px-2" : ""
                        } ${
                          isActive
                            ? "bg-ink font-semibold text-white before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-bronze"
                            : "text-ink-text/85 hover:bg-ink/50 hover:text-white"
                        }`
                      }
                    >
                      <Icon name={item.icon} className="size-[18px] shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {!collapsed && (
        <div className="border-t border-ink-line/60 px-4 py-3 text-[11px] text-ink-text/60">
          STRIDE OS · Contemporary Retail
        </div>
      )}
    </nav>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  const initial = user.full_name.charAt(0).toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex min-h-9 items-center gap-2 rounded-lg border border-line-strong bg-card px-2 py-1 hover:border-ink/35 hover:bg-paper"
      >
        <span className="grid size-7 place-items-center rounded-md bg-ink font-display text-xs font-bold text-white">
          {initial}
        </span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-xs font-semibold text-text">{user.full_name}</span>
          <span className="block text-[11px] text-muted">{user.role === "OWNER" ? "Owner" : "Staff"}</span>
        </span>
        <Icon name="chevron" className="size-4 text-muted" />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-60 rounded-lg border border-line bg-card p-1.5 shadow-lg">
          <div className="border-b border-line px-3 py-2">
            <div className="text-xs font-semibold text-text">{user.full_name}</div>
            <div className="mt-0.5 flex items-center justify-between text-[11px] text-muted">
              <span>@{user.username}</span>
              <Badge variant={user.role === "OWNER" ? "forest" : "neutral"}>
                {user.role === "OWNER" ? "Owner" : "Staff"}
              </Badge>
            </div>
          </div>
          <button
            role="menuitem"
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await logout();
            }}
            className="mt-1 flex min-h-10 w-full items-center gap-2 rounded-md px-3 text-left text-sm text-text hover:bg-paper disabled:opacity-60"
          >
            <Icon name="logout" className="size-4 text-muted" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const crumb = resolveBreadcrumb(location.pathname);

  useEffect(() => setDrawerOpen(false), [location.pathname]);

  return (
    <div
      className={`min-h-dvh bg-paper lg:grid lg:transition-[grid-template-columns] lg:duration-200 lg:ease-out ${
        collapsed ? "lg:grid-cols-[4.25rem_1fr]" : "lg:grid-cols-[15.25rem_1fr]"
      }`}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <aside className="hidden border-r border-ink-line/40 lg:sticky lg:top-0 lg:block lg:h-dvh print:hidden">
        <Sidebar collapsed={collapsed} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-text/50" aria-label="Close menu" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw]">
            <Sidebar onNavigate={() => setDrawerOpen(false)} onCloseMobile={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex min-h-13 items-center justify-between gap-3 border-b border-line bg-card/95 px-4 backdrop-blur sm:px-6 xl:px-7 print:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              className="grid size-9 place-items-center rounded-lg border border-line-strong hover:bg-paper lg:hidden"
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <Icon name="menu" className="size-4.5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden size-8 place-items-center rounded-lg border border-line-strong bg-card text-muted transition-colors hover:border-ink/40 hover:bg-paper hover:text-text lg:grid"
            >
              <Icon name="sidebarToggle" className="size-4" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <span className="truncate font-medium text-muted">{crumb.group}</span>
              {crumb.parent && (
                <>
                  <Icon name="chevronRight" className="size-3.5 shrink-0 text-muted" />
                  <Link to={crumb.parent.to} className="truncate font-display font-semibold text-text hover:text-ink hover:underline">
                    {crumb.parent.label}
                  </Link>
                </>
              )}
              {crumb.subTitle && (
                <>
                  <Icon name="chevronRight" className="size-3.5 shrink-0 text-muted" />
                  <span className="truncate font-medium text-text">{crumb.subTitle}</span>
                </>
              )}
            </nav>
          </div>
          <UserMenu />
        </header>

        <main id="main" tabIndex={-1} className="w-full flex-1 px-4 py-3.5 sm:px-6 sm:py-4 xl:px-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
