import { PortalShell } from "@/components/portal-shell";

const NAV = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/directory", label: "Reference Directory" },
  { href: "/admin/reports", label: "Reports and Analytics" },
  { href: "/admin/users", label: "User Management" },
  { href: "/admin/audit-logs", label: "Audit Logs" },
  { href: "/admin/settings", label: "Settings" },
];

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <PortalShell role="ADMIN" portal="System Administrator" nav={NAV}>
      {children}
    </PortalShell>
  );
}
