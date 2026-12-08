# Deploying Internship Company CRM to Vercel + PostgreSQL

This repository is configured for **Vercel** with **PostgreSQL** (Neon, Supabase, or Vercel Storage Postgres) and single-user passcode authentication.

## 1. Create a PostgreSQL Database
Create a free PostgreSQL database using any of:
- **Neon** (https://neon.tech) — copy the pooled or direct connection string (`postgresql://...?sslmode=require`).
- **Supabase** (https://supabase.com) — copy the PostgreSQL connection string from Project Settings → Database.
- **Vercel Marketplace / Storage** — link a Postgres provider directly inside your Vercel project.

## 2. Push the Prisma Schema to PostgreSQL
Set `DATABASE_URL` in your local `.env` (or export it in your shell), then push the schema once:

```powershell
npx prisma db push
```

## 3. Configure Vercel Environment Variables
In **Vercel Dashboard → Project → Settings → Environment Variables**, add:
- `DATABASE_URL`: Your PostgreSQL connection string (`postgresql://...?sslmode=require`).
- `CRM_PASSWORD`: A strong passcode used to unlock `/login`.
- `AUTH_SECRET` *(optional)*: Extra random secret for signing session cookies (defaults to `CRM_PASSWORD` if left unset).

## 4. Deploy to Vercel
Either:
- Push this repo to GitHub and import it in Vercel (Vercel automatically runs `npm run build` / `prisma generate && next build`), **or**
- Deploy directly from the CLI:

```powershell
npm i -g vercel
vercel --prod
```

## Notes
- **Authentication**: All pages and `/api/*` routes (except `/login`, `/api/auth/*`, and `/api/health`) require a valid session cookie in production.
- **Upload Size**: Keep daily `.xlsx` batches under 4.5 MB (the canonical template and typical daily batches are ~20–150 KB).
- **Local Development**: Point `.env` `DATABASE_URL` to a local PostgreSQL instance (or a Neon dev branch) and set `CRM_PASSWORD` if you want to test the login screen locally.

