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

export function NavList({ items, current }: { items: NavItem[]; current?: string }) {
  return (
    <ul className="flex gap-1 overflow-x-auto lg:flex-col">
      {items.map((item) => (
        <li key={item.href} className="shrink-0">
          <Link
            href={item.href}
            aria-current={item.href === current ? "page" : undefined}
            className="block border-b-4 border-transparent px-3 py-2 text-sm font-medium transition-colors hover:bg-ground aria-[current=page]:border-green aria-[current=page]:bg-yellow-soft aria-[current=page]:font-semibold lg:border-b-0 lg:border-l-4"
          >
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
