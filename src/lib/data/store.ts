import "server-only";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { AuditAction, AuditLog, Claim, Settings, User } from "@/lib/domain/types";
import { DEFAULT_SETTINGS } from "./default-settings";
import { buildSeedClaims } from "./seed";

// Mock database: one JSON file, created from sample data on first use and
// ignored by git. Delete the .mock-data folder to start over. Only the modules
// in src/lib should import this, so Prisma can replace it in one place.

export interface Session {
  token: string;
  userId: number;
  expiresAt: string;
}

export interface Db {
  claims: Claim[];
  auditLogs: AuditLog[];
  sessions: Session[];
  settings: Settings;
  /** Never reused, even after a claim is deleted. */
  nextClaimId: number;
}

export function dataDir(): string {
  return process.env.MOCK_DATA_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), ".mock-data");
}

function dbFile(): string {
  return path.join(dataDir(), "db.json");
}

function save(db: Db) {
  mkdirSync(dataDir(), { recursive: true });
  const temporary = `${dbFile()}.tmp`;
  writeFileSync(temporary, JSON.stringify(db, null, 2));
  renameSync(temporary, dbFile());
}

export function readDb(): Db {
  let text: string;
  try {
    text = readFileSync(dbFile(), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    const claims = buildSeedClaims(new Date());
    const seeded: Db = {
      claims,
      auditLogs: [],
      sessions: [],
      settings: DEFAULT_SETTINGS,
      nextClaimId: claims.length + 1,
    };
    save(seeded);
    return seeded;
  }
  // Files made before the settings existed get the defaults.
  return { settings: DEFAULT_SETTINGS, ...(JSON.parse(text) as Omit<Db, "settings">) };
}

/** Reads, updates and writes in one synchronous step, so requests cannot interleave. */
export function updateDb(update: (db: Db) => Db): void {
  save(update(readDb()));
}

export function withAudit(
  db: Db,
  user: User,
  claimId: number | null,
  actions: AuditAction[],
  at: string,
): Db {
  const firstId = (db.auditLogs.at(-1)?.id ?? 0) + 1;
  const entries = actions.map((action, index) => ({
    id: firstId + index,
    action,
    claimId,
    userId: user.id,
    role: user.role,
    at,
  }));
  return { ...db, auditLogs: [...db.auditLogs, ...entries] };
}
