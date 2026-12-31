# tucanico-dev

## Commands

```
npm install
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```

## Public page

`tucanico.dev` shows the apps listed in `app/sites.ts`. Its status line needs the `BETTERSTACK_` variables below, one monitor for each app with a `monitorIdEnv`. If one is missing or Better Stack does not answer, the line stays hidden.

## Admin

`admin.tucanico.dev` shows the status of the apps listed in `app/admin/apps.ts`. Better Stack says whether each app is up. The rest comes from the app's own `/api/status`. The "Demo sites" tile opens the live links of the portfolio's projects, so it needs `PORTFOLIO_GITHUB_TOKEN`.

Set these in `.env.local` for local use, and in the Vercel project for production:

| Variable | Use |
| --- | --- |
| `ADMIN_PASSWORD` | Sign-in password. Without it, every sign-in is rejected. Changing it signs everyone out. |
| `BETTERSTACK_API_TOKEN` | Reads the monitors |
| `BETTERSTACK_TUCANICO_MONITOR_ID` | Tucanico TV monitor |
| `BETTERSTACK_BUFALA_MONITOR_ID` | Bufala monitor |
| `BETTERSTACK_ARDA_MONITOR_ID` | The Hither Lands monitor |
| `BETTERSTACK_PORTFOLIO_MONITOR_ID` | Portfolio monitor |
| `BETTERSTACK_JOKES_MONITOR_ID` | Very Bad Jokes monitor |
| `BETTERSTACK_CLAUDIA_MONITOR_ID` | Ciao Claudia monitor |
| `TUCANICO_STATUS_TOKEN` | Reads Tucanico TV's `/api/status` |
| `BUFALA_STATUS_TOKEN` | Reads Bufala's `/api/status` |
| `ARDA_STATUS_TOKEN` | Reads The Hither Lands' `/api/status` |
| `PORTFOLIO_STATUS_TOKEN` | Reads Portfolio's `/api/status` |
| `JOKES_STATUS_TOKEN` | Reads Very Bad Jokes's `/api/status` |
| `CLAUDIA_STATUS_TOKEN` | Reads Ciao Claudia's `/api/status` |
| `CRON_SECRET` | Lets only Vercel start the morning check. Any random text of 16 characters or more |
| `RESEND_API_KEY` | Sends the morning email. Both addresses are in `app/morning/email.ts` |
| `PORTFOLIO_GITHUB_TOKEN` | Edits Portfolio's content. Fine-grained GitHub token, only for `Tucanico/portfolio`, with Contents: read and write |

`/content/portfolio` edits the portfolio's content. Saving commits to its `main` branch, so it goes live, from a local run too. "Previous versions" does the same with an earlier version of the file. To make another site editable, give its entry in `app/admin/apps.ts` a `content` part and add its token.

The Vercel project's Firewall has one rule, `Sign-in limit`: 10 requests to `/signin/submit` in 10 minutes for each IP address, then 429. It is not in the code, so a new project needs it added by hand.

### Morning email

Vercel calls `/morning` once a day, between 6:00 and 6:59 UTC (`vercel.json`). It sends an email only when the admin shows a problem that is still there a minute later, or a deadline is 30, 7 or 1 days away. Its runs are in the Vercel project's logs.

Locally, open http://admin.localhost:3000 while `npm run dev` is running.
