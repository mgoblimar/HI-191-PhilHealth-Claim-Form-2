// Runs `prisma migrate dev`, but only against a database on this computer.
// The Supabase database is shared with other groups and must never see it.
import "dotenv/config";
import { spawnSync } from "node:child_process";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

let host = "";
try {
  host = new URL(process.env.DIRECT_URL ?? "").hostname;
} catch {
  // Handled below: an empty or malformed URL is not a local database.
}

if (!LOCAL_HOSTS.includes(host)) {
  console.error(
    `Refusing to run: DIRECT_URL points to "${host || "nothing"}", not a local database.\n` +
      "See \"Database rules\" in README.md.",
  );
  process.exit(1);
}

const result = spawnSync("npx", ["prisma", "migrate", "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
process.exit(result.status ?? 1);
