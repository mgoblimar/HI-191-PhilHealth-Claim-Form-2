"use server";

import { redirect } from "next/navigation";
import { endSession, HOME_PATHS, startSession } from "@/lib/auth/session";
import { USERS } from "@/lib/data/accounts";

export async function signIn(formData: FormData): Promise<void> {
  const user = USERS.find((u) => String(u.id) === formData.get("userId"));
  if (!user) redirect("/login");
  await startSession(user);
  redirect(HOME_PATHS[user.role]);
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/login");
}
