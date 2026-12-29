# Changelog

## 2026-12-30 00:43 — feat(admin): Better Stack uptime and app details

The admin's own check only ran when someone opened the page, so it could disagree with the alerts. Better Stack now decides whether an app is up and gives its uptime for the last 30 days. Each app's `/api/status` adds what an outside check cannot see, such as jobs, server use, errors, deadlines and the deployed version. If one source fails, the page says so and still shows the rest. Tucanico TV's account names and emails are left out, only totals are shown.

## 2026-12-29 17:14 — feat(admin): app status page on the admin subdomain

Gives one place to see whether the project apps are up. Requests to `admin.tucanico.dev` are routed to a password-protected page that checks each app live on every load. The page answers 404 on the public domain, and the admin stays closed while `ADMIN_PASSWORD` is not set.
