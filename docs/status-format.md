# Status format, version 1

What every app answers at `/api/status`, so that the admin can show any app without code written for it.

Status: in use. The admin reads it from any answer with a `schema` field, and still reads the old formats of Tucanico TV and Bufala until both have moved. If something in an answer does not fit, the page says what.

## Rules

1. **The app decides what is a problem.** It knows its own limits. The admin only shows the level it receives. Deadlines are the one exception, see below.
2. **Each problem appears once.** No check sums up other checks.
3. **No personal data.** Totals only: never names, emails, phone numbers or message contents.
4. **A part that cannot be read is reported, not left out.** Its item stays, with the level `unknown`.
5. **Times are ISO 8601 in UTC.** The admin turns them into "5 min ago".

## Request

`GET /api/status` with the header `Authorization: Bearer <token>`. Each app has its own token.

- `200` whenever the app can answer, even if it reports problems.
- `401` with `{ "error": "unauthorized" }` when the token is missing or wrong.
- `503` with `{ "error": "not_configured" }` when the app has no token set. It never answers without one.
- Always `Cache-Control: no-store`.

## Answer

| Field | Type | Meaning |
| --- | --- | --- |
| `schema` | number | Always `1` for this version |
| `app` | string | Fixed short name, such as `bufala` |
| `generatedAt` | time | When the answer was made |
| `deploy` | object | `version` (short commit or null), and optionally `startedAt` and `detail` |
| `usage` | list | Figures with a limit, shown as bars |
| `sections` | list | Everything else, in the order to show it |
| `deadlines` | list | Dates set by hand |

All fields are required. A list with nothing in it is `[]`.

### Item, inside `sections[].items`

A section is `{ "title", "items" }`.

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Fixed name, unique in the whole answer. Never shown |
| `label` | yes | Must make sense alone, because problems are also listed outside their section |
| `value` | yes | Short text or number |
| `level` | no | See levels. Leave it out for plain figures |
| `detail` | no | One line more, such as an error code |
| `at` | no | When it last happened or was last checked |

### Usage

| Field | Required | Meaning |
| --- | --- | --- |
| `id`, `label`, `level`, `detail` | as in an item | |
| `used`, `limit` | yes | Numbers in the same unit. `used` is null if it could not be read |
| `unit` | no | `bytes`, which the admin turns into GB or TB, or any short word |

A figure listed here is not repeated in `sections`.

### Deadline

`{ "id", "date", "what" }`, with `date` as `YYYY-MM-DD`. It has no level: the admin warns from 30 days before, and shows an error once the date has passed.

### Levels

| Level | Meaning | Shown as |
| --- | --- | --- |
| `ok` | Checked and fine | Green |
| `warning` | Works, but needs a look | Yellow, a problem |
| `error` | Broken or stopped | Red, a problem |
| `unknown` | Could not be read | Yellow, a problem |
| left out | A plain figure, nothing to judge | No colour |

## Example

```json
{
  "schema": 1,
  "app": "example",
  "generatedAt": "2026-01-10T12:00:00Z",
  "deploy": { "version": "0123456", "startedAt": "2026-01-10T03:00:00Z", "detail": "fix: something" },
  "usage": [
    { "id": "disk", "label": "Server disk", "used": 6900000000, "limit": 37000000000, "unit": "bytes", "level": "ok" },
    { "id": "whatsapp-messages", "label": "WhatsApp messages today", "used": 290, "limit": 300, "level": "warning" }
  ],
  "sections": [
    {
      "title": "Health",
      "items": [
        { "id": "hourly-check", "label": "Hourly check", "value": "Running", "level": "ok", "at": "2026-01-10T11:55:00Z" },
        { "id": "service-web-risk", "label": "Web Risk", "value": "Failing", "level": "error", "detail": "http_401" }
      ]
    },
    {
      "title": "Usage",
      "items": [
        { "id": "accounts", "label": "Accounts", "value": "4 active, 4 invited" },
        { "id": "user-checks", "label": "Checks made by users", "value": "Not read", "level": "unknown" }
      ]
    }
  ],
  "deadlines": [{ "id": "trial-end", "date": "2026-02-10", "what": "Free trial ends" }]
}
```

## Where today's fields go

| Tucanico TV | New place |
| --- | --- |
| `at` | `generatedAt` |
| `level`, `site` | Dropped: the admin works out the total, and the checks cover the rest |
| `checks` | Section "Checks", without `nightly`, `disk`, `storagebox-space` and `memory` |
| `nightly.catalogue`, `nightly.backup` | Section "Nightly jobs". A job that never ran is an `error` on its own item |
| `server` | `usage`: disk, storage box, memory and traffic. The processor stays in "Checks" |
| `streams`, `waiting`, `costs` | Section "Usage" |
| `accounts` | One item with totals. The list of people goes away |
| `deploy` | `deploy`. If the deploy failed, also an item with `error` |

| Bufala | New place |
| --- | --- |
| `project`, `version` | `app`, `deploy.version` |
| `health` | Section "Health": the hourly check, `error` after 75 minutes of silence, and one item per service |
| `checks` | Section "Checks made by users", one item per period and channel |
| `whatsapp` | `usage` for the two limits, and an item for failed replies |
| `workerProblems` | Section "Email worker", one item per problem and day |
| `errors` | Dropped: each part that could not be read is `unknown` in its own place |
| `deadlines` | `deadlines`, with an `id` |

## Changing the format

Adding an optional field keeps `schema` at `1`, and the admin ignores fields it does not know. Removing a field or changing its meaning needs `schema: 2`.
