import type { Metadata } from "next";
import { signIn } from "@/app/actions/auth";
import { FACILITIES, USERS } from "@/lib/data/accounts";
import type { Role, User } from "@/lib/domain/types";

export const metadata: Metadata = { title: "Sign in" };

const GROUPS: { role: Role; title: string; about: string }[] = [
  { role: "CLERK", title: "Facility clerk", about: "Encode claims and send them to patients" },
  { role: "PATIENT", title: "Patient", about: "Review a claim and sign Part III-B" },
  { role: "ADMIN", title: "System administrator", about: "Manage users, settings and reports" },
];

function accountDetail(user: User): string {
  if (user.role === "CLERK") {
    return FACILITIES.find((f) => f.id === user.facilityId)?.name ?? "";
  }
  return user.memberId ? `PIN ${user.memberId}` : "All facilities";
}

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="flex flex-col justify-between gap-10 border-b-8 border-green bg-yellow p-8 lg:border-r-[1.25rem] lg:border-b-0 lg:p-14">
        <p className="font-semibold">HI 191 class project</p>
        <div>
          <h1 className="text-6xl leading-[0.9] font-extrabold tracking-tight lg:text-8xl">
            Claim
            <br />
            Form 2
          </h1>
          <p className="mt-6 max-w-sm text-lg">
            Encode a confinement claim, get the patient’s signature, and submit it within 60 days of
            discharge.
          </p>
        </div>
        <p className="max-w-sm text-sm">
          Not an official PhilHealth system. Every person and facility here is made up.
        </p>
      </section>

      <section className="flex flex-col justify-center bg-paper p-8 lg:p-14" aria-labelledby="sign-in">
        <h2 id="sign-in" className="text-2xl font-bold">
          Sign in
        </h2>
        <p className="mt-1 text-ink-soft">Pick a demo account. No password is needed yet.</p>
        <form action={signIn} className="mt-8 max-w-xl space-y-7">
          {GROUPS.map((group) => (
            <fieldset key={group.role}>
              <legend className="font-semibold">{group.title}</legend>
              <p className="text-sm text-ink-soft">{group.about}</p>
              <div className="mt-2 divide-y divide-rule border-y border-rule">
                {USERS.filter((user) => user.role === group.role).map((user) => (
                  <button
                    key={user.id}
                    name="userId"
                    value={user.id}
                    className="flex w-full flex-wrap items-baseline justify-between gap-x-4 px-2 py-3 text-left transition-colors hover:bg-yellow-soft"
                  >
                    <span className="font-semibold">{user.name}</span>
                    <span className="text-sm text-ink-soft">{accountDetail(user)}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </form>
      </section>
    </main>
  );
}
