"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavItem {
  href: string;
  label: string;
}

/** The longest matching link wins, so "New Claim" does not also light up "Claim Management". */
function activeHref(items: NavItem[], pathname: string): string | undefined {
  return items
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

// Simple line icons, picked by a word in the link label.
const ICONS: [string, string][] = [
  ["Dashboard", "M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z"],
  ["New", "M12 5v14M5 12h14"],
  ["Directory", "M5 4h13v16H5zM9 8h5M9 12h5"],
  ["Reports", "M5 20V11M12 20V4M19 20v-6"],
  ["User", "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6"],
  ["Audit", "M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z"],
  ["Settings", "M4 7h16M4 17h16M9 4v6M15 14v6"],
  ["Claim", "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"],
];

function Icon({ label }: { label: string }) {
  const path = ICONS.find(([word]) => label.includes(word))?.[1] ?? ICONS[7][1];
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

export function NavList({ items, current }: { items: NavItem[]; current?: string }) {
  return (
    <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-x-hidden">
      {items.map((item) => (
        <li key={item.href} className="shrink-0">
          <Link
            href={item.href}
            aria-current={item.href === current ? "page" : undefined}
            className="flex items-center gap-3 rounded-2xl px-4 py-3 font-semibold transition hover:bg-white/15 aria-[current=page]:bg-white aria-[current=page]:text-[#14532d]"
          >
            <Icon label={item.label} />
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function NavLinks({ items }: { items: NavItem[] }) {
  return <NavList items={items} current={activeHref(items, usePathname())} />;
}
