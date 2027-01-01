import { PortalShell } from "@/components/portal-shell";

const NAV = [{ href: "/patient/claims", label: "My Claims" }];

export default function PatientLayout({ children }: LayoutProps<"/patient">) {
  return (
    <PortalShell role="PATIENT" portal="Patient Portal" nav={NAV}>
      {children}
    </PortalShell>
  );
}
