import { USERS } from "@/lib/data/accounts";
import { MOCK_PROFESSIONALS } from "@/lib/directory/mock-data";
import type { HealthcareProfessional } from "@/types/directory";
import { manilaDate } from "./format";
import type { ClaimProfessional, PartII, ProfessionalSignStatus, User } from "./types";

export const PROFESSIONAL_STATUS_LABELS: Record<ProfessionalSignStatus, string> = {
  NOT_SENT: "Not sent",
  PENDING_SIGNATURE: "Waiting for doctor signature",
  SIGNED: "Signed",
  REJECTED: "Changes requested",
};

/** Converts "Dr. Sample Reyes" or "Dr. Miguel Bautista" into CF2 printed format: "REYES, SAMPLE, MD". */
export function formatDoctorPrintedName(displayName: string): string {
  const cleaned = displayName.replace(/^dr\.?\s+/i, "").trim();
  if (!cleaned) return "";
  if (cleaned.includes(",")) return cleaned.toUpperCase();
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return `${parts[0].toUpperCase()}, MD`;
  const last = parts[parts.length - 1];
  const given = parts.slice(0, -1).join(" ");
  return `${last}, ${given}, MD`.toUpperCase();
}

/** Manila calendar date formatted as "MM-DD-YYYY" for Item 10's Date Signed box. */
export function manilaDateMmDdYyyy(isoTimestamp: string): string {
  const [yyyy, mm, dd] = manilaDate(isoTimestamp).split("-");
  return `${mm}-${dd}-${yyyy}`;
}

export function findDirectoryProfessional(accreditationNo: string): HealthcareProfessional | null {
  const normalized = accreditationNo.trim();
  if (!normalized) return null;
  return MOCK_PROFESSIONALS.find((p) => p.accreditationNo === normalized) ?? null;
}

export function findDoctorUser(accreditationNo: string): User | null {
  const normalized = accreditationNo.trim();
  if (!normalized) return null;
  return (
    USERS.find((u) => u.role === "DOCTOR" && u.accreditationNo === normalized) ?? null
  );
}

/** Search directory professionals by name (including printed format), accreditation number, or specialty. */
export function searchDirectoryProfessionals(query: string): HealthcareProfessional[] {
  const q = query.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, "");
  const sorted = [...MOCK_PROFESSIONALS].sort(
    (a, b) => Number(b.status === "ACCREDITED") - Number(a.status === "ACCREDITED"),
  );
  if (!q) return sorted;
  return sorted.filter((p) => {
    const printed = formatDoctorPrintedName(p.name).toLowerCase();
    if (printed.includes(q)) return true;
    if (p.name.toLowerCase().includes(q)) return true;
    if (p.specialty.toLowerCase().includes(q)) return true;
    if (p.accreditationNo.toLowerCase().includes(q)) return true;
    if (qDigits.length >= 2 && p.accreditationNo.replace(/\D/g, "").includes(qDigits)) return true;
    return false;
  });
}

export function getProfessionalSignStatus(pro: ClaimProfessional): ProfessionalSignStatus {
  if (pro.signatureStatus) return pro.signatureStatus;
  if (pro.signatureDataUrl || pro.dateSigned) return "SIGNED";
  return "NOT_SENT";
}

/** True once a card has been sent to the doctor's portal at least once. */
export function hasBeenSentToDoctor(pro: ClaimProfessional): boolean {
  const status = getProfessionalSignStatus(pro);
  if (status === "PENDING_SIGNATURE" || status === "REJECTED") return true;
  if (status === "SIGNED" && pro.signatureMethod === "PORTAL") return true;
  return Boolean(pro.sentForSignatureAt);
}

export function unsignedProfessionals(partII: PartII): ClaimProfessional[] {
  return partII.professionals.filter((pro) => getProfessionalSignStatus(pro) !== "SIGNED");
}
