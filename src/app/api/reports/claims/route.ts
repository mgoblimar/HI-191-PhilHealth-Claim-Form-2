import type { NextRequest } from "next/server";
import { readFilters } from "@/features/reports/filters";
import { getCurrentUser } from "@/lib/auth/session";
import { FACILITIES, MEMBERS } from "@/lib/data/accounts";
import { listClaims } from "@/lib/data/claims";
import { manilaDate, memberName } from "@/lib/domain/format";
import { claimsToCsv, filterClaims } from "@/lib/domain/reports";

const BYTE_ORDER_MARK = "\uFEFF"; // Excel needs it to read UTF-8.

/** CSV of the filtered claims. Only clerks get patient names, and only for their own facility. */
export async function GET(request: NextRequest): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  if (user.role === "PATIENT") return new Response("Not allowed", { status: 403 });

  const filters = readFilters(Object.fromEntries(request.nextUrl.searchParams), user);
  const csv = claimsToCsv(filterClaims(listClaims(user), filters), {
    facility: (claim) => FACILITIES.find((f) => f.id === claim.facilityId)?.name ?? claim.facilityId,
    patient:
      user.role === "CLERK"
        ? (claim) => {
            const member = MEMBERS.find((m) => m.id === claim.memberId);
            return member ? memberName(member) : claim.memberId;
          }
        : null,
  });
  const today = manilaDate(new Date().toISOString());
  return new Response(BYTE_ORDER_MARK + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cf2-claims-${today}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
