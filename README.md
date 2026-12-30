# HI 191: PhilHealth Claim Form 2

A web app for encoding and managing PhilHealth Claim Form 2 (CF2). Machine problem for HI 191.

**Status:** project scaffold only. No features yet.

## Stack

- Next.js (App Router), TypeScript, Tailwind CSS
- Prisma ORM
- Supabase (PostgreSQL)

## Getting started

Requires Node.js 22.18 or newer in the 22.x line, or 24.11 or newer in the 24.x line.

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:3000. The starter page runs without Supabase credentials. Fill in `.env` before using the database.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:migrate` | Create and apply a migration |
| `npm run db:studio` | Browse the database |

## Notes

This repository is public. Do not commit `.env` or real patient data.
