# Changelog

## 2026-12-29 17:14 — feat(admin): app status page on the admin subdomain

Gives one place to see whether the project apps are up. Requests to `admin.tucanico.dev` are routed to a password-protected page that checks each app live on every load. The page answers 404 on the public domain, and the admin stays closed while `ADMIN_PASSWORD` is not set.
