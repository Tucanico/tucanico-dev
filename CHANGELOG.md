# Changelog

## 2026-12-31 14:36 — chore: Arda Archive is now The Hither Lands

The app has a new name and its own domain, `thehitherlands.com`. The public page and the admin use both. The variables keep `ARDA` in their names, because Vercel already has them that way, and the repository link stays, because the repository was not renamed.

## 2026-12-30 15:26 — chore(admin): sign-in limit in Vercel's Firewall

The limit in the code counts on each server instance, so someone could get more tries than it allows. A Firewall rule in the Vercel project now also stops an address after 10 requests to `/signin/submit` in 10 minutes. Checked on the live site: the eleventh request gets a 429.

## 2026-12-30 14:58 — feat(admin): a morning email when something needs attention

The admin only helps when someone opens it. Vercel now runs the same checks every morning and Resend sends an email, but only when there is something to do. A first problem is checked again a minute later, because a short hiccup should not send an email. Deadlines are named 30, 7 and 1 days before, and every day once they have passed. Other problems repeat each morning until they are fixed, because nothing is stored between runs. Vercel can start the same run twice, so each day has a key that makes Resend send only one.

## 2026-12-30 14:54 — feat(admin): a tile for the demo sites

The portfolio links to sites that nothing watched, so a dead one could go unnoticed. The new tile opens each of them and names those that fail. The list comes from the portfolio's own content, so a new link is checked without any change here. Apps that have a tile are left out, so that each problem appears once. It only shows that a site opens, not that everything in it works.

## 2026-12-30 14:54 — fix(admin): check every field that is shown

An app that sent an object as its version made the whole page fail, for all apps, and a wrong start time showed as "NaN days ago". The fields of `deploy` and the detail of a usage figure are now checked like the rest, so only that app's tile says what is wrong.

## 2026-12-30 14:50 — refactor: TypeScript

The site started in JavaScript, and the admin followed it. It reads data from six apps, Better Stack and GitHub, where types catch the most mistakes, so all of it is now TypeScript in strict mode, tests included. Nothing changes in how it looks or works. `npm run typecheck` checks the types, and GitHub runs it too. TypeScript stays on version 6, because the lint tools do not accept 7 yet. The types say what an answer should hold; `readStandard` still checks what an app really sends.

## 2026-12-30 14:30 — feat(admin): quick links on each app

When an app has a problem, its code, hosting and logs are now one click away. Cloudflare documents no link to a single app's logs, so those open the page for all of them.

## 2026-12-30 14:21 — feat(admin): Very Bad Jokes and Ciao Claudia

Two more apps on the page, in the common status format. Ciao Claudia's stories and photos had stopped working while its home page still opened, so nothing had noticed.

## 2026-12-30 12:53 — feat(admin): previous versions in the content editor

A save goes live at once, and going back meant using GitHub. The editor now lists the current version and the ten before it, and can restore any of them. It asks first and names what would be undone. The old version is saved as a new commit, so nothing leaves the history. Restoring shares every check with saving, and only accepts a version from the list: GitHub also serves commits of forks through a repository's own address. A version that breaks today's rules is refused.

## 2026-12-30 12:46 — feat(site): a page for the apps

`tucanico.dev` was empty. It now shows the public apps, with a picture and a line for each, and says whether they all work. The status comes from the monitors the admin already reads, through `/up`, which answers with nothing but the names of the apps that are down and asks Better Stack at most once a minute. It is loaded after the page, so a slow answer never delays it. The line stays hidden rather than guess when an app is not watched.

## 2026-12-30 12:15 — refactor(admin): only the common status format

Tucanico TV and Bufala now send the common format too, so the code that read their old ones is gone, with its tests. An answer without `schema` is reported on the page as "schema is missing".

## 2026-12-30 12:09 — feat(brand): TUC logo and the Tucanico TV look

The sites had no logo or icon, and did not look related to Tucanico TV. Both now use its small globe with only "TUC" on it, in teal so that the two are not confused, as the browser and home screen icon and on the pages. Both also take that app's look: black, dark rounded boxes, white and glass buttons, a bar at the top. The proxy lets the two icon files through without a session, because the sign-in page shows them. The logo is in `brand/` in six colours; the teal one is copied to `app/icon.svg`.

## 2026-12-30 11:51 — feat(admin): examples in the empty fields of the content editor

An empty field gave no hint of the format expected. It now shows an example: the first value that field already has in the content, so other sites get theirs without any setup.

## 2026-12-30 11:39 — feat(admin): content editor for the portfolio

The portfolio's content is one JSON file on GitHub, so every small edit meant a commit by hand. The admin now builds a form from that repository's own schema, checks the content on the server and commits it, then tells when it is live. Nothing in it is specific to the portfolio, so other sites can use it with their own schema. A file that changed in the meantime is never overwritten. Loading and saving check the session themselves, besides the proxy, and saving refuses requests from other sites. Adds `ajv`, the validator the portfolio's build already uses.

## 2026-12-30 11:03 — feat(admin): Arda Archive and Portfolio

Two more apps on the page. Both use the common status format, so they need no code of their own.

## 2026-12-30 10:47 — feat(admin): common status format

Each app answered in its own way, so every new one needed its own code here. The admin now reads one common format, described in `docs/status-format.md`, from any app that sends it. The app itself says what is a problem. Tucanico TV and Bufala keep working with their old formats until they move. An answer that does not fit names the faulty part on the page.

## 2026-12-30 10:38 — fix(admin): a failed nightly job counts once

Tucanico TV reports its nightly jobs one by one and again as a single check, so one failed backup showed as two problems. The check is now left out when a job already reports the problem. It still counts alone, because that can mean that no job ran.

## 2026-12-30 10:34 — feat(admin): tile design with problems first

The page listed every figure with the same weight, so a problem was easy to miss. Each app is now a tile that opens with a count of its problems and their list, then its main usage as bars, then its sections folded. The badge says "All good" only when Better Stack reports the app up, both sources answered and no row is a problem. The sign-in page has the same style. This design was chosen from four mock-ups.

## 2026-12-30 10:08 — feat(admin): Bufala problems follow its status format

The Bufala section was built from one healthy answer, so its problems were shown as raw data. It now follows the documented format. The hourly check counts as down after 75 minutes of silence, and each failing service is named. WhatsApp use above 80% of a limit, failed replies, email worker problems and parts that could not be read are warnings. A part that comes back empty no longer hides the rest of the section.

## 2026-12-30 10:06 — ci: checks on every push and pull request

Lint and tests only helped when someone remembered to run them. GitHub Actions now runs lint, tests and the build on every push to `main` and on every pull request. It uses no secrets, because the tests never call a real service. It does not hold back Vercel, which deploys on its own.

## 2026-12-30 10:03 — test(admin): lint and automated tests

The only check was the build, so a mistake in the sign-in could go live unnoticed. ESLint now runs with Next.js's rules, and Vitest covers the session, the attempt limit, the routing between the public site and the admin, the failures of each status source and what the page shows of each app. No test calls a real service. ESLint stays on version 9 because the plugins Next.js uses do not accept version 10 yet.

## 2026-12-30 09:51 — feat(admin): sign-out button and limited sign-in attempts

A session could only be ended by clearing cookies, and nothing slowed down password guessing. The projects page now has a sign-out button. Five wrong passwords from one address block it for 15 minutes. The count lives in each server instance's memory, so on Vercel it slows guessing down but is not a strict limit.

## 2026-12-30 09:47 — feat(admin): password-only sign-in page

The browser's login popup asked for a username that was never used. A sign-in page now asks only for the password and keeps the session for 30 days in a signed cookie. The signature depends on `ADMIN_PASSWORD`, so changing the password ends every open session.

## 2026-12-30 00:43 — feat(admin): Better Stack uptime and app details

The admin's own check only ran when someone opened the page, so it could disagree with the alerts. Better Stack now decides whether an app is up and gives its uptime for the last 30 days. Each app's `/api/status` adds what an outside check cannot see, such as jobs, server use, errors, deadlines and the deployed version. If one source fails, the page says so and still shows the rest. Tucanico TV's account names and emails are left out, only totals are shown.

## 2026-12-29 17:29 — chore(deps): Next.js security update

Next.js 16.4.2 and `semver` had known moderate vulnerabilities, and Next.js stopped builds to warn about it. `npm audit fix` moved Next.js to 16.5.3, inside the range `package.json` already allowed.

## 2026-12-29 17:22 — feat(admin): Tucanico TV and Bufala on the status page

The first version listed two placeholder apps. The page now tracks the two that matter for now, Tucanico TV and Bufala.

## 2026-12-29 17:14 — feat(admin): app status page on the admin subdomain

Gives one place to see whether the project apps are up. Requests to `admin.tucanico.dev` are routed to a password-protected page that checks each app live on every load. The page answers 404 on the public domain, and the admin stays closed while `ADMIN_PASSWORD` is not set.
