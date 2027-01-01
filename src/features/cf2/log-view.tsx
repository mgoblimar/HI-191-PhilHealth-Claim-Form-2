"use client";

import { useEffect } from "react";
import { logClaimView } from "@/app/actions/part-iii";

/** Logs the view after the page is on screen, so prefetching a link does not count as one. */
export function LogView({ claimId, version }: { claimId: number; version: number }) {
  useEffect(() => {
    void logClaimView(claimId);
  }, [claimId, version]);
  return null;
}
