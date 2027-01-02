import { describe, expect, test } from "vitest";
import { makeClaim, makePartII } from "@/test/factories";
import {
  filterAndSortClaims,
  nextDraftStage,
  primaryClaimAction,
  type EnrichedClaimRow,
} from "./claims-list";

describe("primaryClaimAction & nextDraftStage", () => {
  test("jumps a fresh draft without confinement dates to Stage 2.1 with 'Continue'", () => {
    const draft = makeClaim({
      id: 11,
      status: "DRAFT",
      partII: makePartII({ admittedAt: null, dischargedAt: null }),
      partIIIA: null,
    });
    expect(nextDraftStage(draft)).toBe("2-1");
    expect(primaryClaimAction(draft)).toEqual({
      label: "Continue",
      href: "/main/claims/11/edit/2-1",
    });
  });

  test("jumps a draft with confinement filled but missing case rate or unsigned doctor to Stage 2.2", () => {
    const missingRate = makeClaim({
      id: 12,
      status: "DRAFT",
      partII: makePartII({ firstCaseRate: null }),
      partIIIA: null,
    });
    expect(nextDraftStage(missingRate)).toBe("2-2");

    const unsignedDoctor = makeClaim({
      id: 13,
      status: "DRAFT",
      partII: makePartII({
        firstCaseRate: "J18.9",
        professionals: [
          { accreditationNo: "1011-000104729-1", name: "REYES, SAMPLE, MD", coPay: null, signatureStatus: "PENDING_SIGNATURE" },
        ],
      }),
      partIIIA: null,
    });
    expect(nextDraftStage(unsignedDoctor)).toBe("2-2");
  });

  test("jumps a draft with Part II complete to Stage 3.1 (Charges)", () => {
    const readyForCharges = makeClaim({
      id: 14,
      status: "DRAFT",
      partII: makePartII({
        firstCaseRate: "J18.9",
        professionals: [
          { accreditationNo: "1011-000104729-1", name: "REYES, SAMPLE, MD", coPay: null, signatureStatus: "SIGNED" },
        ],
      }),
      partIIIA: null,
    });
    expect(nextDraftStage(readyForCharges)).toBe("3-1");
  });

  test("shows 'Edit' for sent, needs-correction, signed, and approved claims, and hides for submitted", () => {
    expect(primaryClaimAction(makeClaim({ id: 5, status: "PENDING_PATIENT_SIGNATURE" }))).toEqual({
      label: "Edit",
      href: "/main/claims/5/edit/1",
    });
    expect(
      primaryClaimAction(
        makeClaim({
          id: 6,
          status: "NEEDS_CORRECTION",
          correction: { parts: ["HCI_CHARGES"], note: "Fix room charge", reportedAt: "2027-01-01T00:00:00Z" },
        }),
      ),
    ).toEqual({
      label: "Edit",
      href: "/main/claims/6/edit/3-1",
    });
    expect(primaryClaimAction(makeClaim({ id: 7, status: "SIGNED" }))?.label).toBe("Edit");
    expect(primaryClaimAction(makeClaim({ id: 8, status: "APPROVED" }))?.label).toBe("Edit");
    expect(primaryClaimAction(makeClaim({ id: 9, status: "SUBMITTED" }))).toBeNull();
  });
});

describe("filterAndSortClaims", () => {
  const rows: EnrichedClaimRow[] = [
    {
      claim: makeClaim({
        id: 1,
        seriesNo: "CF2-000001",
        status: "DRAFT",
        partII: makePartII({ dischargedAt: "2026-12-20T10:00" }),
      }),
      patientName: "HALIMBAWA, ANA SUBOK",
      patientPin: "00-000000001-1",
    },
    {
      claim: makeClaim({
        id: 2,
        seriesNo: "CF2-000002",
        status: "SUBMITTED",
        partII: makePartII({ dischargedAt: "2026-12-28T10:00" }),
      }),
      patientName: "PAGSUBOK, BEN JR LARAWAN",
      patientPin: "00-000000002-2",
    },
    {
      claim: makeClaim({
        id: 3,
        seriesNo: "CF2-000003",
        status: "DRAFT",
        partII: makePartII({ dischargedAt: null }),
      }),
      patientName: "HUWARAN, CARLA TULAD",
      patientPin: "00-000000003-3",
    },
  ];

  test("filters by search query (series no., name tokens, or PIN digits) and status", () => {
    expect(
      filterAndSortClaims(rows, { query: "ben pagsubok", status: "ALL", sort: "NEWEST" }).map(
        (r) => r.claim.id,
      ),
    ).toEqual([2]);

    expect(
      filterAndSortClaims(rows, { query: "0000000033", status: "ALL", sort: "NEWEST" }).map(
        (r) => r.claim.id,
      ),
    ).toEqual([3]);

    expect(
      filterAndSortClaims(rows, { query: "", status: "DRAFT", sort: "NEWEST" }).map(
        (r) => r.claim.id,
      ),
    ).toEqual([3, 1]);
  });

  test("sorts by newest, oldest, discharge date (keeping blank dates last), and patient name", () => {
    expect(
      filterAndSortClaims(rows, { query: "", status: "ALL", sort: "OLDEST" }).map((r) => r.claim.id),
    ).toEqual([1, 2, 3]);

    expect(
      filterAndSortClaims(rows, { query: "", status: "ALL", sort: "DISCHARGE_DESC" }).map(
        (r) => r.claim.id,
      ),
    ).toEqual([2, 1, 3]);

    expect(
      filterAndSortClaims(rows, { query: "", status: "ALL", sort: "PATIENT_ASC" }).map(
        (r) => r.claim.id,
      ),
    ).toEqual([1, 3, 2]);
  });
});
