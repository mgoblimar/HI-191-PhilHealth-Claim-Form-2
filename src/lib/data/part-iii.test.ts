import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Claim } from "@/lib/domain/types";
import { makePartII, makePartIIIA } from "@/test/factories";
import { MEMBERS, USERS } from "./accounts";
import { createClaim, getClaim, savePartII } from "./claims";
import { getSettings, savePartIIIA, updateSettings } from "./part-iii";

const [clerk, , , , admin] = USERS;

/** J18.9 pays 10,500 to the hospital and 4,500 to doctors in the sample rates. */
const charges = makePartIIIA({
  hci: { ...makePartIIIA().hci, actual: 12000, benefit: 999999, paidByMember: true },
  pf: { ...makePartIIIA().pf, actual: 4500 },
});

function draft(): Claim {
  const claim = createClaim(clerk, MEMBERS[0].id);
  return savePartII(clerk, claim.id, claim.version, makePartII());
}

function pending(): Claim {
  const claim = draft();
  return savePartIIIA(clerk, claim.id, claim.version, charges, { send: true });
}

beforeEach(() => {
  process.env.MOCK_DATA_DIR = mkdtempSync(path.join(tmpdir(), "cf2-"));
});
afterEach(() => {
  rmSync(process.env.MOCK_DATA_DIR!, { recursive: true });
  delete process.env.MOCK_DATA_DIR;
});

describe("saving Part III-A", () => {
  test("takes the benefit from the case rates, not from the form", () => {
    expect(pending().partIIIA?.hci.benefit).toBe(10500);
  });

  test("adds up the breakdown instead of trusting the total", () => {
    const claim = draft();
    const hciBreakdown = {
      roomAndBoard: 100,
      drugsAndMedicines: 20,
      laboratoryAndDiagnostic: 3,
      operatingRoom: 0,
      supplies: 0,
      others: 0.5,
    };
    const pfLines = [
      { doctor: "A", amount: 10 },
      { doctor: "B", amount: 5 },
    ];
    const saved = savePartIIIA(
      clerk,
      claim.id,
      claim.version,
      { ...charges, hciBreakdown, pfLines },
      { send: false },
    );
    expect(saved.partIIIA?.hci.actual).toBe(123.5);
    expect(saved.partIIIA?.pf.actual).toBe(15);
  });

  test("drops the payer when there is no co-pay", () => {
    const claim = draft();
    const covered = { ...charges, hci: { ...charges.hci, actual: 100 } };
    const saved = savePartIIIA(clerk, claim.id, claim.version, covered, { send: false });
    expect(saved.partIIIA?.hci.paidByMember).toBe(false);
  });

  test("saves an unfinished draft but refuses to send it", () => {
    const claim = draft();
    const unfinished = { ...charges, hci: { ...charges.hci, paidByMember: false } };
    expect(() =>
      savePartIIIA(clerk, claim.id, claim.version, unfinished, { send: true }),
    ).toThrow(/who pays/i);
    expect(getClaim(clerk, claim.id)?.partIIIA).toBeNull();
    expect(savePartIIIA(clerk, claim.id, claim.version, unfinished, { send: false }).status).toBe("DRAFT");
  });

  test("updates the benefit when the case rate in Part II changes", () => {
    const claim = pending();
    const edited = savePartII(clerk, claim.id, claim.version, makePartII({ firstCaseRate: "I10" }));
    expect(edited.partIIIA?.hci.benefit).toBe(6300);
    expect(edited.status).toBe("DRAFT");
  });
});

describe("settings", () => {
  test("only an administrator can change settings", () => {
    const discountRates = { SENIOR: 25, PWD: 20, PERSONAL: 5 };
    expect(() => updateSettings(clerk, { discountRates })).toThrow();
    updateSettings(admin, { discountRates });
    expect(getSettings().discountRates).toEqual(discountRates);
  });
});
