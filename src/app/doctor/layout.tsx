import { PortalShell } from "@/components/portal-shell";

const NAV = [{ href: "/doctor/claims", label: "Claims for Signing" }];

export default function DoctorLayout({ children }: LayoutProps<"/doctor">) {
  return (
    <PortalShell role="DOCTOR" portal="Doctor Portal" nav={NAV}>
      {children}
    </PortalShell>
  );
}
