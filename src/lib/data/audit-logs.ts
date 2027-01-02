import "server-only";
import { manilaDate } from "@/lib/domain/format";
import type { AuditAction, AuditLog, User } from "@/lib/domain/types";
import { WorkflowError } from "@/lib/domain/workflow";
import { USERS } from "./accounts";
import { readDb } from "./store";

export interface AuditLogFilters {
  userId?: number | null;
  action?: AuditAction | null;
  claimQuery?: string;
  fromDate?: string;
  toDate?: string;
}

export interface AuditLogRow extends AuditLog {
  userName: string;
  claimSeriesNo: string | null;
  claimDeleted: boolean;
}

function requireAdmin(user: User) {
  if (user.role !== "ADMIN") {
    throw new WorkflowError("Only a system administrator can view audit logs.");
  }
}

/** Lists audit log rows newest-first for an admin, enriched with user names and claim series numbers. */
export function listAuditLogs(user: User, filters: AuditLogFilters = {}): AuditLogRow[] {
  requireAdmin(user);
  const db = readDb();

  const usersById = new Map(USERS.map((u) => [u.id, u.name]));
  const claimsById = new Map(db.claims.map((c) => [c.id, c.seriesNo]));

  const query = filters.claimQuery?.trim().toUpperCase() ?? "";
  const normalizedIdQuery = query.startsWith("#") ? query.slice(1) : query;
  const fromDate = filters.fromDate?.trim() ?? "";
  const toDate = filters.toDate?.trim() ?? "";

  const rows: AuditLogRow[] = [];

  for (let i = db.auditLogs.length - 1; i >= 0; i -= 1) {
    const entry = db.auditLogs[i];

    if (filters.userId && entry.userId !== filters.userId) continue;
    if (filters.action && entry.action !== filters.action) continue;

    if (fromDate || toDate) {
      const entryDate = manilaDate(entry.at);
      if (fromDate && entryDate < fromDate) continue;
      if (toDate && entryDate > toDate) continue;
    }

    const claimSeriesNo = entry.claimId !== null ? (claimsById.get(entry.claimId) ?? null) : null;
    const claimDeleted = entry.claimId !== null && claimSeriesNo === null;

    if (query) {
      if (entry.claimId === null) continue;
      const idMatches = String(entry.claimId) === normalizedIdQuery;
      const seriesMatches = claimSeriesNo !== null && claimSeriesNo.toUpperCase().includes(query);
      if (!idMatches && !seriesMatches) continue;
    }

    rows.push({
      ...entry,
      userName: usersById.get(entry.userId) ?? `User #${entry.userId}`,
      claimSeriesNo,
      claimDeleted,
    });
  }

  return rows;
}
