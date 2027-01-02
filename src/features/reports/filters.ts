import { CLAIM_STATUSES } from "@/lib/domain/status";
import type { ReportFilters } from "@/lib/domain/reports";
import type { User } from "@/lib/domain/types";

type Query = Record<string, string | string[] | undefined>;

const isDate = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** Reads filters from the URL. Unknown values are ignored, and clerks always get their own facility. */
export function readFilters(query: Query, user: User): ReportFilters {
  const facilityId = typeof query.facility === "string" && query.facility ? query.facility : null;
  return {
    basis: query.basis === "SUBMITTED" ? "SUBMITTED" : "DISCHARGE",
    from: isDate(query.from) ? query.from : null,
    to: isDate(query.to) ? query.to : null,
    status: CLAIM_STATUSES.find((status) => status === query.status) ?? null,
    facilityId: user.role === "ADMIN" ? facilityId : user.facilityId,
  };
}

export function toQuery(filters: ReportFilters): string {
  const entries = {
    basis: filters.basis,
    from: filters.from,
    to: filters.to,
    status: filters.status,
    facility: filters.facilityId,
  };
  return new URLSearchParams(
    Object.entries(entries).filter((entry): entry is [string, string] => entry[1] !== null),
  ).toString();
}
