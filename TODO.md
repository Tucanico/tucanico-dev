# TODO

- Add a rate limit rule for `/signin/submit` in the Vercel project's Firewall, if the plan includes it. The limit in `app/admin/signin/attempts.js` counts per server instance.
- Trim Tucanico TV's `/api/status` to the fields the admin shows. The change belongs in that app's repository.
