import { PortalShell } from "@/components/portal-shell";

const NAV = [
  { href: "/main/dashboard", label: "Dashboard" },
  { href: "/main/claims/new", label: "New Claim (CF2)" },
  { href: "/main/claims", label: "Claim Management" },
  { href: "/main/directory", label: "Reference Directory" },
  { href: "/main/reports", label: "Reports and Analytics" },
];

export default function MainLayout({ children }: LayoutProps<"/main">) {
  return (
    <PortalShell role="CLERK" portal="Main Portal" nav={NAV}>
      {children}
    </PortalShell>
  );
}
