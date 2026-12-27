# Beacon — Self-Hosted Web Analytics

Privacy-first, cookie-free analytics on [Convex](https://convex.dev). Built to replace [Beam Analytics](https://beamanalytics.io/), with 7 months of migrated history and a real-time multi-site dashboard.

> Built by [Rahul Sahani](https://www.rsahani.space) with the help of [Claude](https://claude.ai) (Anthropic).

---

## Features

- Track pageviews and custom events across registered sites with a dependency-free browser script.
- See traffic update automatically. New hits schedule a rollup after five seconds, and a 02:00 UTC job reconciles the previous day.
- Compare pageviews, daily visitors and sessions to the preceding period. Choose a preset or up to 366 UTC dates and export daily counts as CSV.
- Explore pages, referrers, countries, devices, browsers, operating systems, UTM campaigns and custom events.
- Keep analytics private with a single operator login and authenticated Convex subscriptions.

## Quick start

With Node.js 24 and npm, start from the repository root.

```sh
npm run dev
```

On a new checkout, follow the Convex prompt to choose a cloud development deployment or a local backend. The command installs missing dependencies, creates the dashboard credentials, configures Convex authentication, and starts Next.js on your machine. Subsequent runs reuse your existing credentials.

Open [the local dashboard](http://127.0.0.1:3000) and sign in with `DASHBOARD_TOKEN` from `dashboard/.env.local`. Keep that file private. Use the port shown in the terminal if 3000 is busy.

Use `npm run setup` to configure development without starting the dashboard. Use `npm run doctor` to check the development URLs, sign-in, website registry, hosted script, and collector without recording a visit. For a local backend, keep `npm run dev` running while you run the check in another terminal.

## Add a website

1. Open the dashboard for the collector you want to use. Development and production have separate registries and data. For a live website, use the production dashboard to get the production tracking code.
2. Click **Add website**. Paste the domain or a complete URL and optionally give it a display name. Beacon uses only the hostname, so `www.example.com` and `example.com` are distinct.
3. Click **Get tracking code**. Choose **HTML** or **Next.js**, copy the snippet and install it once in the shared page layout. Replace any earlier Beacon snippet on that site to prevent duplicate pageviews.
4. Publish the website and visit it. The tracking dialog shows the latest event as it arrives. Charts refresh shortly afterward.

Select a site and click **Tracking code** to reopen the instructions. Registering an existing hostname also opens its instructions and preserves the original name. All snippets use the shared tracker served by that deployment.

If **Check installation** is still waiting after a visit, open the browser’s Network tab on the tracked site. Check that `/beacon.js` loads and `POST /track` returns `204` from the same collector. If your site uses a Content Security Policy, add the collector origin to `script-src` and `connect-src`.

### Verification

```sh
npm test                   # isolated Convex, tracker and dashboard tests
npm run typecheck          # backend, tests and dashboard
npm run check              # all of the above plus the production build
npm run build:tracker      # regenerate the hosted and standalone trackers
```

Tests use a simulated Convex database and synthetic traffic. No live credentials are required for CI.

## Deployment

**Upgrading an existing installation** requires coordinated dashboard and backend changes. Configure the key pair before switching traffic. Old session cookies will require a fresh login. Existing events and rollups remain compatible. New breakdowns populate on the next rollup for each date.

1. From the repository root, install the Convex CLI with `npm ci` and make sure it is connected to the intended Convex project. For a new production configuration, use a separate checkout with no development credentials and run `npm run --silent setup:auth` to create `dashboard/.env.local`.
2. Set the dashboard host’s environment variables before building.

   | Variable | Value |
   | --- | --- |
   | `NEXT_PUBLIC_CONVEX_URL` | The production deployment’s `.convex.cloud` URL. Next.js embeds it at build time. |
   | `DASHBOARD_TOKEN` | The operator access key from the production credentials file. Keep it server-side. |
   | `BEACON_SIGNING_KEY` | The private signing key from the same file. Keep it server-side. |

3. From the checkout with the matching signing key, set the public verification key with `npm run --silent setup:auth | npx convex env set --prod BEACON_JWKS`. Apply the Convex functions with `npx convex deploy` as part of the dashboard rollout.
4. Deploy the Next.js app over HTTPS with `dashboard` as the root. On Vercel, keep **Include files outside the root directory** enabled. [`dashboard/vercel.json`](dashboard/vercel.json) installs dependencies from both lockfiles so Next.js can resolve the generated Convex API in the repository root. The build command is `npm run build`.
5. Sign in to the production dashboard, confirm the intended websites are registered, and copy their tracking code. The historical import inserts new rows, so reserve it for a one-time migration.

### Optional self-hosted snippets

The dashboard snippets load a shared `/beacon.js` from Convex. For an inline Next.js alternative, copy `tracker/BeaconScript.tsx`, provide `NEXT_PUBLIC_BEACON_SITE_ID` and `NEXT_PUBLIC_BEACON_ENDPOINT` (including `/track`) and mount it once. The static files under `tracker/sites` are an alternative for sites serving their own JavaScript.

After editing `tracker/beacon.js`, run `npm run build:tracker` and commit the regenerated files. Set `BEACON_ENDPOINT` to override the endpoint in standalone files. Hosted snippets always post to the origin that served the script.

## Custom events

From any tracked page:

```js
window.beacon("signup_click", { plan: "pro" });
window.beacon("video_played", { id: "intro" });
```

Custom events appear after the scheduled rollup. Expand a name to inspect the latest 20 occurrences in the selected period. Keep each request under 8 KiB and custom names within 100 characters. Check for a 204 response from `/track`. A 400 indicates invalid input, 404 an unregistered site and 413 an oversized payload.

## Interpreting the metrics

- A visitor is a daily hash of IP, user agent, site and UTC day. The dashboard sums daily unique counts. Returning on a second day counts again.
- Sessions group pageviews by tab session within a day. Bounce rate measures single-page sessions. Average duration spans the first and last pageview of multi-page sessions only.
- Daily breakdowns retain up to 20 entries per dimension. Period rankings combine these daily leaders, so long-tail counts can be incomplete. Shares use all pageviews as the denominator.
- The dashboard supports 100 registered sites. Rollups target personal traffic volumes and stop above 10,000 events per site per day. Large events may hit Convex transaction limits sooner. Check scheduled function failures if totals fall behind.
- Page loads and history traversal are tracked. Browsers with the Navigation API also report client-side route changes. Query-string and fragment-only changes do not create duplicate pageviews.

## Privacy

The visitor tracker sets no cookies. It keeps a tab identifier in session storage, falling back to memory when storage is blocked. The collector uses the IP for hashing and omits it from stored event fields. New referrers retain only the origin, and paths omit query strings and fragments. Review paths, page titles, campaign tags and custom data before instrumenting a site. These can contain personal information. The operator dashboard uses its own HTTP-only login cookie.

See [architecture](docs/ARCHITECTURE.md) for the data flow and [Convex custom JWT integration](https://docs.convex.dev/auth/advanced/custom-jwt) for the verification configuration.

## Built with

- [Convex](https://convex.dev) — backend, database, cron, HTTP actions
- [Next.js](https://nextjs.org) — dashboard
- [Recharts](https://recharts.org) — pageview chart
- [Tailwind CSS](https://tailwindcss.com) — styling
- [Claude](https://claude.ai) (Anthropic) — this project was designed and built with the help of Claude Code
