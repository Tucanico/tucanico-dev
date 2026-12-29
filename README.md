# tucanico-dev

## Commands

```
npm install
npm run dev
npm run build
```

## Admin

`admin.tucanico.dev` shows the live status of the apps listed in `app/admin/apps.js`.

- Set `ADMIN_PASSWORD` in `.env.local` for local use, and in the Vercel project for production. Without it, the admin rejects every login.
- The browser asks for a username and a password. Any username works.
- Locally, open http://admin.localhost:3000 while `npm run dev` is running.
