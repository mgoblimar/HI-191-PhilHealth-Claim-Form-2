import type { Metadata } from "next";
import Image from "next/image";
import { signIn } from "@/app/actions/auth";
import { FACILITIES, USERS } from "@/lib/data/accounts";
import type { Role } from "@/lib/domain/types";

export const metadata: Metadata = { title: "Sign in" };

const GROUPS: { role: Role; title: string }[] = [
  { role: "CLERK", title: "Facility clerk" },
  { role: "DOCTOR", title: "Accredited doctor" },
  { role: "PATIENT", title: "Patient" },
  { role: "ADMIN", title: "System administrator" },
];

export default function LoginPage() {
  return (
    <main
      className="grid min-h-dvh items-center gap-8 bg-cover bg-center p-5 lg:h-dvh lg:grid-cols-[6fr_5fr] lg:overflow-hidden lg:p-12"
      style={{ backgroundImage: "linear-gradient(100deg, rgb(242 249 236 / .96) 20%, rgb(242 249 236 / .80) 55%, rgb(31 92 42 / .55)), url('/philhealth-building.jpg')" }}
    >
      <section className="flex h-full flex-col justify-between gap-8">
        <Image src="/philhealth-logo.png" alt="PhilHealth" width={220} height={72} className="h-auto w-52" priority />
        <div>
          <h1 className="text-5xl font-extrabold tracking-tight text-[#1f5c2a] lg:text-7xl">Welcome back!</h1>
          <p className="mt-4 max-w-md text-xl">
            Log in to Claim Form 2 to prepare, sign and submit claims in one place.
          </p>
          <span className="mt-6 block h-2 w-24 rounded-full bg-yellow" />
        </div>
        <p className="text-sm">HI 191 class project. Not an official PhilHealth system.</p>
      </section>

      <section aria-labelledby="sign-in" className="rise w-full max-w-lg justify-self-center rounded-[2rem] bg-paper p-8 shadow-2xl sm:p-12">
        <h2 id="sign-in" className="text-center text-3xl font-extrabold">Log in to your account</h2>
        <p className="mt-2 text-center text-ink-soft">We’re glad to see you again.</p>
        <form action={signIn} className="mt-8">
          <label htmlFor="userId" className="font-semibold">Demo account</label>
          <div className="mt-2 flex items-center gap-3 rounded-2xl border-2 border-rule p-2 focus-within:border-green focus-within:ring-4 focus-within:ring-green/25">
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#eaf4e2] text-[#1f5c2a]">
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6" />
              </svg>
            </span>
            <select id="userId" name="userId" required defaultValue="" className="min-h-11 w-full min-w-0 cursor-pointer bg-transparent text-lg outline-none">
              <option value="" disabled>Choose your account</option>
              {GROUPS.map((group) => (
                <optgroup key={group.role} label={group.title}>
                  {USERS.filter((user) => user.role === group.role).map((user) => {
                    const facility = FACILITIES.find((f) => f.id === user.facilityId);
                    const label =
                      user.role === "DOCTOR" && user.accreditationNo
                        ? `${user.name} (${user.accreditationNo})`
                        : facility
                          ? `${user.name}, ${facility.name}`
                          : user.name;
                    return (
                      <option key={user.id} value={user.id}>
                        {label}
                      </option>
                    );
                  })}
                </optgroup>
              ))}
            </select>
          </div>
          <button className="mt-6 min-h-14 w-full rounded-2xl bg-linear-to-r from-[#1f5c2a] to-[#3d8f2a] text-lg font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl">
            Log in
          </button>
        </form>
        <p className="mt-6 border-t border-rule pt-4 text-center text-sm text-ink-soft">
          No password is needed for this demo.
        </p>
      </section>
    </main>
  );
}
