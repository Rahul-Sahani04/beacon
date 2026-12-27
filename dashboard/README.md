# Beacon dashboard

From the repository root, run `npm run dev` to start Convex and Next.js. Sign in with the access key in `dashboard/.env.local`. Click **Add website** for a new domain or **Tracking code** for an existing one.

See the [quick start](../README.md#quick-start) for local setup and the [deployment guide](../README.md#deployment) for production. The dashboard imports generated types and function references from the root Convex project.

```sh
npm run dev
npm run doctor
npm run typecheck
npm --prefix dashboard run build
```

The operator signs in with `DASHBOARD_TOKEN`. Keep both that key and `BEACON_SIGNING_KEY` on the server. Only the Convex URL is public. The browser exchanges its HTTP-only session cookie for short-lived read access at `POST /api/token`.
