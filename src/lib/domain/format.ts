import type { Member } from "./types";

const TIME_ZONE = "Asia/Manila";

const pesoFormat = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function peso(amount: number): string {
  return `₱${pesoFormat.format(amount)}`;
}

/** The form's order: last name, first name, extension, middle name. */
export function memberName(member: Member): string {
  const given = [member.firstName, member.extension, member.middleName].filter(Boolean).join(" ");
  return `${member.lastName}, ${given}`;
}

/** Calendar date in Manila, "YYYY-MM-DD", of a UTC timestamp. */
export function manilaDate(timestamp: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(timestamp));
}

/** Formats a "YYYY-MM-DD" date or the date part of a "YYYY-MM-DDTHH:mm" wall time. */
export function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", dateStyle: "medium" }).format(
    new Date(`${value.slice(0, 10)}T00:00:00Z`),
  );
}

export function formatTimestamp(timestamp: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}
