import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { makePartII } from "@/test/factories";
import { MEMBERS, USERS } from "./accounts";
import { listAuditLogs } from "./audit-logs";
import { createClaim, deleteClaim, savePartII } from "./claims";
import { updateDb, withAudit } from "./store";

const [clerkOne, clerkTwo, , , admin] = USERS;

beforeEach(() => {
  process.env.MOCK_DATA_DIR = mkdtempSync(path.join(tmpdir(), "cf2-audit-"));
});

afterEach(() => {
  rmSync(process.env.MOCK_DATA_DIR!, { recursive: true });
  delete process.env.MOCK_DATA_DIR;
});

describe("listAuditLogs", () => {
  test("only allows administrators", () => {
    expect(() => listAuditLogs(clerkOne)).toThrow(/administrator/i);
  });

  test("returns entries newest first and resolves user names and deleted claims", () => {
    const first = createClaim(clerkOne, MEMBERS[0].id);
    const second = createClaim(clerkTwo, MEMBERS[1].id);
    savePartII(clerkOne, first.id, first.version, makePartII());
    deleteClaim(clerkTwo, second.id);

    const rows = listAuditLogs(admin);
    expect(rows.map((r) => r.action)).toEqual([
      "CLAIM_DELETED",
      "CLAIM_EDITED",
      "CLAIM_CREATED",
      "CLAIM_CREATED",
    ]);

    expect(rows[0]).toMatchObject({
      action: "CLAIM_DELETED",
      userName: clerkTwo.name,
      claimId: second.id,
      claimSeriesNo: null,
      claimDeleted: true,
    });
    expect(rows[1]).toMatchObject({
      action: "CLAIM_EDITED",
      userName: clerkOne.name,
      claimId: first.id,
      claimSeriesNo: first.seriesNo,
      claimDeleted: false,
    });
  });

  test("filters by user, action, claim, and Manila date range", () => {
    const c1 = createClaim(clerkOne, MEMBERS[0].id);
    const c2 = createClaim(clerkTwo, MEMBERS[1].id);
    savePartII(clerkOne, c1.id, c1.version, makePartII());

    // Add an entry on a different Manila calendar date (2026-12-20 in Manila)
    updateDb((db) =>
      withAudit(db, admin, null, ["SETTINGS_CHANGED"], "2026-12-20T04:00:00.000Z"),
    );

    expect(listAuditLogs(admin, { userId: clerkTwo.id })).toHaveLength(1);
    expect(listAuditLogs(admin, { action: "CLAIM_EDITED" })).toHaveLength(1);
    expect(listAuditLogs(admin, { claimQuery: c1.seriesNo })).toHaveLength(2);
    expect(listAuditLogs(admin, { claimQuery: `#${c2.id}` })).toHaveLength(1);
    expect(
      listAuditLogs(admin, { fromDate: "2026-12-20", toDate: "2026-12-20" }).map((r) => r.action),
    ).toEqual(["SETTINGS_CHANGED"]);
  });
});
