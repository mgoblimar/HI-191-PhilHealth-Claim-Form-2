import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import { FACILITIES, MEMBERS } from "@/lib/data/accounts";
import { formatDate, memberName } from "@/lib/domain/format";
import { FILING_LIMIT_DAYS, FILING_WARNING_DAYS, type filingDeadlines } from "@/lib/domain/reports";
import { ChartCard } from "./charts";

function DaysLeft({ days, flag }: Pick<ReturnType<typeof filingDeadlines>[number], "days" | "flag">) {
  const left = FILING_LIMIT_DAYS - days;
  if (flag === "LATE") return <strong className="text-danger">Late by {-left} days</strong>;
  const text = left === 0 ? "Due today" : `${left} days left`;
  if (flag === "NEAR") return <strong className="rounded-sm bg-yellow px-2 py-0.5">{text}</strong>;
  return <>{text}</>;
}

/** Patient names and links are for clerks only; an administrator sees series numbers. */
export function DeadlinesTable({
  deadlines,
  isClerk,
}: {
  deadlines: ReturnType<typeof filingDeadlines>;
  isClerk: boolean;
}) {
  return (
    <ChartCard title={`Claims near the ${FILING_LIMIT_DAYS}-day filing limit`}>
      <p className="-mt-2 mb-3 text-sm text-ink-soft">
        Every claim not yet submitted, whatever the date and status filters say. Flagged from day{" "}
        {FILING_WARNING_DAYS} after discharge.
      </p>
      {deadlines.length === 0 ? (
        <p>Every claim with a discharge date has been submitted.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Series no.</th>
                <th scope="col">{isClerk ? "Patient" : "Facility"}</th>
                <th scope="col">Discharged</th>
                <th scope="col" className="num">Days since</th>
                <th scope="col">Time left</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {deadlines.map(({ claim, days, flag }) => {
                const member = MEMBERS.find((m) => m.id === claim.memberId);
                const facility = FACILITIES.find((f) => f.id === claim.facilityId);
                return (
                  <tr key={claim.id}>
                    <td className="whitespace-nowrap tabular-nums">
                      {isClerk ? (
                        <Link className="link" href={`/main/claims/${claim.id}`}>
                          {claim.seriesNo}
                        </Link>
                      ) : (
                        claim.seriesNo
                      )}
                    </td>
                    <td>{isClerk ? member && memberName(member) : facility?.name}</td>
                    <td className="whitespace-nowrap">{formatDate(claim.partII.dischargedAt)}</td>
                    <td className="num">{days}</td>
                    <td className="whitespace-nowrap">
                      <DaysLeft days={days} flag={flag} />
                    </td>
                    <td>
                      <StatusBadge status={claim.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </ChartCard>
  );
}
