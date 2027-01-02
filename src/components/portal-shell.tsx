import Image from "next/image";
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
    <div
      className="print-plain min-h-dvh bg-cover bg-center bg-fixed lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]"
      style={{ backgroundImage: "linear-gradient(rgb(244 248 240 / .90), rgb(244 248 240 / .90)), url('/philhealth-building.jpg')" }}
    >
      <a href="#content" className="btn btn-primary sr-only focus:not-sr-only focus:absolute focus:z-10">
        Skip to content
      </a>
      <aside className="no-print m-3 flex flex-col rounded-3xl bg-linear-to-b from-[#1f5c2a] to-[#123a1b] text-white shadow-lg lg:sticky lg:top-3 lg:h-[calc(100dvh-1.5rem)]">
        <div className="flex flex-col items-center px-4 pt-5 pb-3 text-center">
          <div className="rounded-2xl bg-white p-3">
            <Image src="/philhealth-logo.png" alt="PhilHealth" width={200} height={66} className="h-auto w-44" />
          </div>
          <p className="mt-3 text-xl font-extrabold">Claim Form 2</p>
          <p className="text-sm text-white/75">{portal}</p>
        </div>
        <nav aria-label={portal} className="min-h-0 px-3 lg:flex-1 lg:overflow-y-auto">
          <Suspense fallback={<NavList items={nav} />}>
            <NavLinks items={nav} />
          </Suspense>
        </nav>
        <div className="m-3 rounded-2xl bg-white/10 p-3">
          <Suspense fallback={<p className="text-sm">Loading…</p>}>
            <SignedInUser role={role} />
          </Suspense>
          <form action={signOut}>
            <button className="mt-3 w-full rounded-full bg-white/15 py-2 font-semibold transition hover:bg-yellow hover:text-ink">
              Sign out →
            </button>
          </form>
        </div>
      </aside>
      <div className="flex min-h-dvh min-w-0 flex-col">
        <main id="content" className="m-3 ml-3 flex-1 rounded-3xl bg-white/70 p-4 sm:p-6 lg:ml-0">
          {children}
        </main>
        <footer className="px-6 pb-3 text-sm text-ink-soft">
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
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-yellow font-bold text-ink">
        {user.name.split(" ").slice(0, 2).map((w) => w[0]).join("")}
      </span>
      <div className="min-w-0 text-sm">
        <p className="font-semibold">{user.name}</p>
        {user.role === "DOCTOR" && user.accreditationNo ? (
          <p className="leading-snug text-white/80">Acc. No. {user.accreditationNo}</p>
        ) : (
          facility && <p className="leading-snug text-white/80">{facility.name}</p>
        )}
      </div>
    </div>
  );
}
