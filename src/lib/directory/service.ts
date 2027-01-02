import { createClient } from "@/lib/supabase/client";
import type { HealthcareProfessional, HealthFacility, PhilHealthMember } from "@/types/directory";
import {
  DIRECTORY_ORDER_COLUMN,
  DIRECTORY_SEARCH_COLUMNS,
  DIRECTORY_TABLES,
  USE_MOCK_DATA,
  mapFacilityRow,
  mapMemberRow,
  mapProfessionalRow,
  type DirectoryTableKey,
} from "./config";
import { MOCK_FACILITIES, MOCK_MEMBERS, MOCK_PROFESSIONALS } from "./mock-data";

/** Client-side service: the UI calls these and never sees where the data comes from. */

const MOCK_DELAY_MS = 450;
const ROW_LIMIT = 500;

function words(query?: string): string[] {
  return (query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
}

async function mockFilter<T>(rows: T[], query: string | undefined, haystack: (row: T) => string): Promise<T[]> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
  const terms = words(query);
  return rows.filter((row) => {
    const text = haystack(row).toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}

/** Every search word must match at least one search column. */
async function liveSearch<T>(
  table: DirectoryTableKey,
  query: string | undefined,
  map: (row: Record<string, unknown>) => T,
): Promise<T[]> {
  let request = createClient()
    .from(DIRECTORY_TABLES[table])
    .select("*")
    .order(DIRECTORY_ORDER_COLUMN[table])
    .limit(ROW_LIMIT);
  for (const term of words(query)) {
    // Strip characters that would break the PostgREST filter syntax or act as wildcards.
    const safe = term.replace(/[%_,()*\\]/g, "");
    if (!safe) continue;
    request = request.or(DIRECTORY_SEARCH_COLUMNS[table].map((column) => `${column}.ilike.%${safe}%`).join(","));
  }
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => map(row as Record<string, unknown>));
}

export async function fetchFacilities(query?: string): Promise<HealthFacility[]> {
  if (USE_MOCK_DATA) return mockFilter(MOCK_FACILITIES, query, (f) => `${f.name} ${f.pan}`);
  return liveSearch("facilities", query, mapFacilityRow);
}

export async function fetchProfessionals(query?: string): Promise<HealthcareProfessional[]> {
  if (USE_MOCK_DATA) return mockFilter(MOCK_PROFESSIONALS, query, (p) => `${p.name} ${p.accreditationNo}`);
  return liveSearch("professionals", query, mapProfessionalRow);
}

export async function fetchMembers(query?: string): Promise<PhilHealthMember[]> {
  if (USE_MOCK_DATA) return mockFilter(MOCK_MEMBERS, query, (m) => `${m.fullName} ${m.firstName} ${m.lastName} ${m.pin}`);
  return liveSearch("members", query, mapMemberRow);
}
