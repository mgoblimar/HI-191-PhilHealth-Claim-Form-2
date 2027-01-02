# HI 191: PhilHealth Claim Form 2

A web app for encoding and managing PhilHealth Claim Form 2 (CF2, revised September 2018). Machine problem for HI 191. This is a class project, not an official PhilHealth system.

**Status:** portals, sign-in, the claim workflow and reports run on mock data. Pages that still need their owner are marked "For … to build".

## Stack

- Next.js 16 (App Router), TypeScript, Tailwind CSS 4. Read [AGENTS.md](AGENTS.md) before writing code: this version differs from older tutorials.
- Prisma ORM and Supabase (PostgreSQL), not connected yet
- Vitest for unit tests

## Getting started

Requires Node.js 22.18 or newer in the 22.x line, or 24.11 or newer in the 24.x line.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and pick a demo account. No `.env` is needed while the app uses mock data.

Mock data is saved in `.mock-data/`, which git ignores. Delete that folder to start over with fresh samples.

## Who builds what

| Part | File | Owner |
| --- | --- | --- |
| Part I | `src/features/cf2/stage-1-part-i.tsx` | Lea |
| Part II, items 1 to 7 | `src/features/cf2/stage-2-1-part-ii.tsx` | Je |
| Part II, items 8 to 10 | `src/features/cf2/stage-2-2-part-ii.tsx` | MacB |
| Part III-A and III-B | `src/features/cf2/stage-3-*.tsx`, `src/app/patient` | Xenix |
| Part IV | `src/features/cf2/stage-4-part-iv.tsx` | Lea |
| Dashboards, Settings, Login | `src/app/*/dashboard`, `src/app/admin/settings`, `src/app/login` | Lea |
| Claim Management, Reference Directory | `src/app/main/claims/page.tsx`, `src/app/*/directory` | MacB |
| User Management, Audit Logs | `src/app/admin/users`, `src/app/admin/audit-logs` | Je |
| Reports and Analytics | `src/app/*/reports` | Xenix |

## How a claim moves

`DRAFT` → `PENDING_PATIENT_SIGNATURE` → `SIGNED` → `APPROVED` (checked by the clerk) → `SUBMITTED`

- A patient who reports a problem moves the claim to `NEEDS_CORRECTION`.
- Changing Part II or Part III-A after the claim was sent returns it to `DRAFT`, clears the signature and shows the patient a notice.

These rules live in `src/lib/domain/workflow.ts`.

## Part III

- `computePartIIIA` in `src/lib/domain/part-iii-a.ts` computes each co-pay, `max(0, actual - discount - benefit)`, and picks the option to tick on the form. The server runs it again on every save.
- The PhilHealth benefit comes from the case rates in Part II item 9. The amounts in `src/lib/data/default-settings.ts` are **samples, not real rates**. A second medical case rate pays 20% hospital and 30% professional fee; a second procedure pays 10% and 40%.
- Patients sign with a typed name or a drawn signature. Switch between them in Admin Portal → Settings, where the discount rates are too.
- If the patient cannot use the portal, the clerk uploads the signed page or records a representative in Stage 3.2.
- Uploaded scans and signatures are served by `src/app/api/claims/[id]/files/[kind]`, which checks that the user may open the claim.
- In the database, Part III-A is the `ClaimCharges` table and Part III-B is `MemberConsent`, each with at most one row per claim. Clearing a signature deletes the `MemberConsent` row.
- Settings are the `Settings` table (a single row) and `CaseRates`.

## Adding your part

- Start each page and server action with `await requireRole("CLERK")` (or `PATIENT`, `ADMIN`).
- Read and change claims only through `src/lib/data/claims.ts`. It checks that the user may touch the claim and writes the audit log.
- Save Part II with `savePartII`, so the signature rule above is applied.
- Shared types are in `src/lib/domain/types.ts`. Every section of the form has its own table in `prisma/schema.prisma`, drawn in `docs/erd/cf2-erd-sections.png`. Change a table in your own branch if your part needs it.

## Database rules

The Supabase database is **shared with other class groups**.

- Our tables live in their own Postgres schema, `cf2`.
- **Never run `prisma migrate dev` or `prisma migrate reset` against the shared database.** Prisma treats the other groups' tables as drift and can offer to wipe everything.
- Use `npm run db:migrate:local`, which refuses to run unless `DIRECT_URL` points to a database on your own computer.
- One person generates the first migration on `main` after the branches merge. It is applied to the shared database with `prisma migrate deploy`, once the group agrees.
- Read the other groups' tables through the Supabase client in `src/lib/supabase`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm test` | Run unit tests |
| `npm run typecheck` | Check types |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:migrate:local` | Create and apply a migration to a local database |
| `npm run db:studio` | Browse the database |

## Checks on pull requests

- **CI** runs lint, typecheck, test and build on your branch merged into `main`. "ready to merge" passes only when all four do.
- **no conflicts** runs when you push a branch, and lists the files that conflict. GitHub does not start CI on a pull request until they are fixed.

To look for conflicts before you push: `git fetch`, then `bash scripts/check-conflicts.sh origin/main HEAD`.

## Notes

This repository is public. Do not commit `.env` or real patient data.
