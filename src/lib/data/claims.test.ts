import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { makePartII } from "@/test/factories";
import { MEMBERS, USERS } from "./accounts";
import { createClaim, deleteClaim, getClaim, listClaims, savePartII, savePartIV } from "./claims";
import { readDb } from "./store";

const [clerkOne, clerkTwo, ana, , admin] = USERS;

beforeEach(() => {
  process.env.MOCK_DATA_DIR = mkdtempSync(path.join(tmpdir(), "cf2-"));
});
afterEach(() => {
  rmSync(process.env.MOCK_DATA_DIR!, { recursive: true });
  delete process.env.MOCK_DATA_DIR;
});

describe("who can see a claim", () => {
  test("a clerk sees only claims of their own facility", () => {
    expect(listClaims(clerkOne).every((c) => c.facilityId === "F1")).toBe(true);
    expect(listClaims(clerkTwo).every((c) => c.facilityId === "F2")).toBe(true);
    expect(listClaims(clerkOne).length).toBeGreaterThan(0);
  });

  test("an administrator sees every claim", () => {
    expect(listClaims(admin).length).toBe(readDb().claims.length);
  });

  test("a patient does not see a draft that was never sent to them", () => {
    const draft = createClaim(clerkOne, ana.memberId!);
    expect(listClaims(ana).map((c) => c.id)).not.toContain(draft.id);
    expect(getClaim(ana, draft.id)).toBeNull();
  });

  test("another facility's clerk cannot open a claim", () => {
    const claim = createClaim(clerkOne, MEMBERS[0].id);
    expect(getClaim(clerkTwo, claim.id)).toBeNull();
  });
});

describe("changing a claim", () => {
  test("a new claim is a draft of the clerk's facility and is logged", () => {
    const claim = createClaim(clerkOne, MEMBERS[0].id);
    expect(claim).toMatchObject({ status: "DRAFT", facilityId: "F1", memberId: MEMBERS[0].id });
    expect(readDb().auditLogs.at(-1)).toMatchObject({ action: "CLAIM_CREATED", claimId: claim.id });
  });

  test("refuses an unknown member", () => {
    expect(() => createClaim(clerkOne, "nobody")).toThrow();
  });

  test("another facility's clerk cannot edit or delete a claim", () => {
    const claim = createClaim(clerkOne, MEMBERS[0].id);
    expect(() => savePartII(clerkTwo, claim.id, claim.version, makePartII())).toThrow();
    expect(() => deleteClaim(clerkTwo, claim.id)).toThrow();
  });

  test("refuses to save over someone else's newer change", () => {
    const claim = createClaim(clerkOne, MEMBERS[0].id);
    savePartII(clerkOne, claim.id, claim.version, makePartII());
    expect(() =>
      savePartII(clerkOne, claim.id, claim.version, makePartII({ firstCaseRate: "I10" })),
    ).toThrow(/changed/i);
  });

  test("deletes a draft and never reuses its number", () => {
    const first = createClaim(clerkOne, MEMBERS[0].id);
    deleteClaim(clerkOne, first.id);
    expect(getClaim(clerkOne, first.id)).toBeNull();
    expect(createClaim(clerkOne, MEMBERS[0].id).seriesNo).not.toBe(first.seriesNo);
  });

  test("saves Part IV for the claim's facility clerk and logs the edit", () => {
    const claim = createClaim(clerkOne, MEMBERS[0].id);
    const updated = savePartIV(clerkOne, claim.id, claim.version, {
      representativeName: "JUAN DELA CRUZ",
      designation: "BILLING CLERK",
      dateSigned: "2027-01-01",
    });
    expect(updated.partIV).toEqual({
      representativeName: "JUAN DELA CRUZ",
      designation: "BILLING CLERK",
      dateSigned: "2027-01-01",
    });
    expect(updated.version).toBe(claim.version + 1);
    expect(readDb().auditLogs.at(-1)).toMatchObject({ action: "CLAIM_EDITED", claimId: claim.id });
    expect(() =>
      savePartIV(clerkTwo, claim.id, updated.version, {
        representativeName: "OTHER CLERK",
        designation: "CLERK",
        dateSigned: "2027-01-01",
      }),
    ).toThrow();
  });
});
