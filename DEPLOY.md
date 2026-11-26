# Deploying (Vercel, free Hobby plan)

| App | Folder | Live URL |
|---|---|---|
| Main app | `resume-fe-main` | https://resume-builder-app-chi-plum.vercel.app |
| Admin UI | `resume-db` | https://resume-builder-admin-six.vercel.app |
| Backend API | `resume-be-main` | https://resume-builder-api-virid.vercel.app |

All three are projects in the Vercel account `antonionavarrorun-code` (Hobby). The database (Supabase Postgres) holds everything, including the generated DOCX files (table `resume_file`).
Nothing is stored on Vercel itself.

## Update the live site

Pushing to GitHub does **not** redeploy, because the projects aren't linked to the repo. After committing, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy-vercel.ps1            # all three
powershell -ExecutionPolicy Bypass -File .\deploy-vercel.ps1 -Only api  # or: app, admin
```

It uploads only committed files (never `.env` or `resume-be-main/output`). On a new PC, run `npx vercel login` once first.

## Settings (Vercel dashboard → project → Settings → Environment Variables)

- **Backend:** the values from `deploy/secrets/vercel-backend.env` (kept on the maintainer's PC, never committed), plus `CORS_ORIGINS` = the two site URLs, comma-separated.
- **Main app and Admin UI:** `VITE_API_URL` = `https://resume-builder-api-virid.vercel.app/api`.

After changing a variable, redeploy that project, because the values are read at build time and at startup.

The backend runs in region `cle1` (Cleveland, next to the database), set in `resume-be-main/vercel.json`.

## Admin login

`ADMIN_EMAIL` / `ADMIN_PASSWORD` from the backend environment. The account is created or repaired on the first request after a deploy.

## Limits to keep in mind

- Hobby is for personal, non-commercial use (Vercel Terms, section 4).
- Exceeding a monthly limit pauses that feature until the 30-day period resets. Check Vercel → Usage.
- Runtime logs are kept for 1 hour.
