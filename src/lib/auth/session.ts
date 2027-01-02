import "server-only";
import { randomBytes } from "node:crypto";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { USERS } from "@/lib/data/accounts";
import { readDb, updateDb } from "@/lib/data/store";
import type { Role, User } from "@/lib/domain/types";

// Mock sign-in: anyone can pick a demo account, no password. Replace the body
// of these functions with Supabase Auth; the pages only use their signatures.

const COOKIE_NAME = "cf2_session";
const SESSION_HOURS = 8;

export const HOME_PATHS: Record<Role, string> = {
  CLERK: "/main/dashboard",
  PATIENT: "/patient/claims",
  DOCTOR: "/doctor/claims",
  ADMIN: "/admin/dashboard",
};

export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  // Cache Components needs this before a page reads the clock or the mock database.
  await io();
  const session = readDb().sessions.find((s) => s.token === token);
  if (!session || session.expiresAt < new Date().toISOString()) return null;
  return USERS.find((user) => user.id === session.userId) ?? null;
}

/** Call at the top of every page and server action. Sends other roles to their own portal. */
export async function requireRole(role: Role): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== role) redirect(HOME_PATHS[user.role]);
  return user;
}

export async function startSession(user: User): Promise<void> {
  const now = new Date();
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(now.getTime() + SESSION_HOURS * 3_600_000);
  updateDb((db) => ({
    ...db,
    sessions: [
      ...db.sessions.filter((s) => s.expiresAt > now.toISOString()),
      { token, userId: user.id, expiresAt: expires.toISOString() },
    ],
  }));
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function endSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  updateDb((db) => ({ ...db, sessions: db.sessions.filter((s) => s.token !== token) }));
  cookieStore.delete(COOKIE_NAME);
}
