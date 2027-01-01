import { Suspense } from "react";
import type { ReactNode } from "react";
import { signOut } from "@/app/actions/auth";
import { requireRole } from "@/lib/auth/session";
import { FACILITIES } from "@/lib/data/accounts";
import type { Role } from "@/lib/domain/types";
import { NavLinks, NavList, type NavItem } from "./nav-links";

interface PortalShellProps {
  role: Role;
  portal: string;
  nav: NavItem[];
  children: ReactNode;
}

export function PortalShell({ role, portal, nav, children }: PortalShellProps) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <a href="#content" className="btn btn-primary sr-only focus:not-sr-only focus:absolute focus:z-10">
        Skip to content
      </a>
      <aside className="no-print border-b border-rule bg-paper lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
        <div className="border-t-8 border-yellow px-4 pt-4 pb-3">
          <p className="font-display text-xl leading-tight font-extrabold tracking-tight">Claim Form 2</p>
          <p className="text-sm text-ink-soft">{portal}</p>
        </div>
        <nav aria-label={portal} className="lg:flex-1 lg:py-2">
          <Suspense fallback={<NavList items={nav} />}>
            <NavLinks items={nav} />
          </Suspense>
        </nav>
        <div className="flex items-center justify-between gap-3 border-t border-rule px-4 py-3 lg:block">
          <Suspense fallback={<p className="text-sm text-ink-soft">Loading…</p>}>
            <SignedInUser role={role} />
          </Suspense>
          <form action={signOut}>
            <button className="link text-sm lg:mt-2">Sign out</button>
          </form>
        </div>
      </aside>
      <div className="flex min-h-dvh min-w-0 flex-col">
        <main id="content" className="w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
        <footer className="border-t border-rule px-4 py-4 text-sm text-ink-soft sm:px-8">
          HI 191 class project. Not an official PhilHealth system. Sample data only.
        </footer>
      </div>
    </div>
  );
}

async function SignedInUser({ role }: { role: Role }) {
  const user = await requireRole(role);
  const facility = FACILITIES.find((f) => f.id === user.facilityId);
  return (
    <div className="text-sm">
      <p className="font-semibold">{user.name}</p>
      {facility && <p className="text-ink-soft">{facility.name}</p>}
    </div>
  );
}
