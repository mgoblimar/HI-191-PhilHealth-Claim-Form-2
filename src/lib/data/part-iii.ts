import "server-only";
import { computeRow, sumAmounts, validatePartIIIA, withBenefit } from "@/lib/domain/part-iii-a";
import type {
  ChargeRow,
  Claim,
  PartIIIA,
  Settings,
  User,
} from "@/lib/domain/types";
import { editClaim, sendToPatient, WorkflowError } from "@/lib/domain/workflow";
import { changeClaim, editAudit, requireClerk } from "./claims";
import { readDb, updateDb, withAudit } from "./store";

export function getSettings(): Settings {
  return readDb().settings;
}

export function updateSettings(
  user: User,
  patch: Partial<Pick<Settings, "signatureStyle" | "discountRates">>,
): void {
  if (user.role !== "ADMIN") throw new WorkflowError("Only the administrator can change settings.");
  const now = new Date().toISOString();
  updateDb((db) =>
    withAudit({ ...db, settings: { ...db.settings, ...patch } }, user, null, ["SETTINGS_CHANGED"], now),
  );
}

function withoutUnusedPayer(row: ChargeRow): ChargeRow {
  if (computeRow(row).coPay > 0) return row;
  return { ...row, paidByMember: false, paidByHmo: false, paidByOthers: null };
}

/** Recomputes everything the clerk does not type: totals, benefit and unused payers. */
function normalize(input: PartIIIA, claim: Claim, settings: Settings): PartIIIA {
  const { hciBreakdown, pfLines } = input;
  const totals: PartIIIA = {
    ...input,
    hci: {
      ...input.hci,
      actual: hciBreakdown ? sumAmounts(Object.values(hciBreakdown)) : input.hci.actual,
    },
    pf: {
      ...input.pf,
      actual: pfLines ? sumAmounts(pfLines.map((line) => line.amount)) : input.pf.actual,
    },
  };
  const result = withBenefit(totals, claim.partII, settings.caseRates);
  return { ...result, hci: withoutUnusedPayer(result.hci), pf: withoutUnusedPayer(result.pf) };
}

export function savePartIIIA(
  user: User,
  id: number,
  version: number,
  input: PartIIIA,
  { send }: { send: boolean },
): Claim {
  requireClerk(user);
  const settings = getSettings();
  return changeClaim(user, id, version, (claim, now) => {
    const partIIIA = normalize(input, claim, settings);
    const edited = editClaim(claim, { partIIIA }, now);
    const audit = editAudit(claim, edited.claim, edited.signatureCleared);
    if (!send) return { claim: edited.claim, audit };

    const [problem] = Object.values(validatePartIIIA(partIIIA));
    if (problem) throw new WorkflowError(problem);
    return { claim: sendToPatient(edited.claim, now), audit: [...audit, "CLAIM_SENT_FOR_SIGNATURE"] };
  });
}
