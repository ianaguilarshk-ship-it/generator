# Deploying (Vercel, free Hobby plan)

Three Vercel projects, all from this one GitHub repo. Each `git push` to `main` redeploys them.

| Project | Root Directory | Framework preset |
|---|---|---|
| Backend API | `resume-be-main` | Express |
| Main app | `resume-fe-main` | Vite |
| Admin UI | `resume-db` | Vite |

The database (Supabase Postgres) holds everything, including the generated DOCX files (table `resume_file`).
Nothing is stored on Vercel itself.

## 1. Backend

Vercel → Add New → Project → import this repo.

- Root Directory: `resume-be-main`
- Environment Variables: paste the contents of `deploy/secrets/vercel-backend.env` (kept on the maintainer's PC, never committed).
- Deploy, then open `https://<backend>.vercel.app/api/resumes/list`. It should show `{"error":"No token provided"}`.

The function runs in region `cle1` (Cleveland, next to the database), set in `resume-be-main/vercel.json`.

## 2. Main app and admin UI

Repeat Add New → Project for `resume-fe-main` and for `resume-db`, each with:

- `VITE_API_URL` = `https://<backend>.vercel.app/api`

`VITE_API_URL` is built into the page, so redeploy the app after changing it.

## 3. Allow the two sites to call the backend

Backend project → Settings → Environment Variables:

- `CORS_ORIGINS` = `https://<main-app>.vercel.app,https://<admin>.vercel.app` (comma-separated, no trailing slash)

Then Deployments → ⋯ → Redeploy.

## Admin login

`ADMIN_EMAIL` / `ADMIN_PASSWORD` from the backend environment. The account is created or repaired on the first request after a deploy.

## Limits to keep in mind

- Hobby is for personal, non-commercial use (Vercel Terms, section 4).
- Exceeding a monthly limit pauses that feature until the 30-day period resets. Check Vercel → Usage.
- Runtime logs are kept for 1 hour.
