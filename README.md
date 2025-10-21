
# Lesson Feedback (Next.js, Pages Router)

- Auto-loads Contacts & Curriculum from published CSVs (with runtime env fallback via `/api/public-env`).
- Robust CSV parsing; cache-busted fetches; strand normalization.
- Optional sheet auto-refresh; Contacts Admin (merge/replace/remember link) with search.
- Login: password + tutor selection/typing; cookies are Secure in production, not in local dev.
- Email sending via Nodemailer; adds Year focus, Tutor, sign-off, contact line.
- Student dropdown alphabetized + search; year selection not restricted by student.
- **Pronoun-aware tokens**: `{name}`, `{topic}`, `{they}`, `{them}`, `{their}`, `{theirs}`, `{themself}`, `{is_are}`, `{has_have}`, `{does_do}` (capitalized forms supported).
- Export sent emails (CSV). Mobile-friendly layout.
- **Clear** button to reset the form quickly on mobile.
- Footer: “© Success Tutoring Parramatta • Feedback tool by Kevin John Abu”.

## Env vars
See `.env.example`. In development on `http://localhost`, cookies are set without `Secure`; in production (Vercel/HTTPS) they are `Secure`.

## Routes
- `/` app, `/login` login
- `/api/login`, `/api/logout`, `/api/public-env`, `/api/send-feedback`, `/api/health`
