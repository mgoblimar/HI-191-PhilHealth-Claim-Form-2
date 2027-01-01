import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser, HOME_PATHS } from "@/lib/auth/session";

export default function Page() {
  return (
    <Suspense fallback={<p className="p-6">Loading…</p>}>
      <GoToPortal />
    </Suspense>
  );
}

async function GoToPortal(): Promise<never> {
  const user = await getCurrentUser();
  redirect(user ? HOME_PATHS[user.role] : "/login");
}
