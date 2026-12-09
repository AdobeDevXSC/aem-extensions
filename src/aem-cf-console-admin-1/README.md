# WKND Headless extension

Extension point `aem/cf-console-admin/1` (service: **AEM CF Console**). It adds a
**WKND Headless** dropdown to the Content Fragments Console header and ships the
demo apps it opens.

## What it does

- **Preview** opens `/?aemHost=…&imsToken=…` on the extension's deployed CDN in a new tab (the WKND landing page).
- **In-Context Editing** opens the same app in Universal Editor at `https://experience.adobe.com/#/@<imsOrg>/aem/editor/canvas/…`.

Both read `aemHost`, `auth.imsToken` and (for editing) `auth.imsOrg` from the host's
shared context on every click, URL-encode them, and show an error toast if one is
missing. On an HTTPS `*.adobeio-static.net` deployment the target uses the current
origin, keeping `STAGE` and `PROD` separate. Local and other previews use the
fixed hosted demo fallback in [extension.js](./web-src/src/extension.js), not the
deployment namespace. Update that fallback if previews should target a different
workspace.
In-context editing also needs a site set up for Universal Editor and the
right AEM permissions.

**Demo-only token handoff.** The links carry a bearer token. Use short-lived demo
tokens and don't copy, log, bookmark or share the links. The receiving app imports
`aemHost` and `imsToken` into its session settings and removes them from its own URL
right away, but that can't undo exposure in the first request, server logs, browser
history or Universal Editor's outer URL.

## What it uses

| Piece | Where | Role |
| --- | --- | --- |
| Extension page | `web-src/` | Registers the header menu (`wkndheadless-extension.html`) |
| `aem-cors-proxy` | `actions/aem-cors-proxy/` | Read-only proxy the apps use to reach AEM Publish |
| Demo apps | `apps/` | What the menu opens (below) |

It needs no secrets. `aem-cors-proxy` takes `AEM_PUBLISH_HOST` (default host) and
`PROXY_ALLOWED_ORIGINS` (extra CORS origins), both optional.

### `aem-cors-proxy`

Web action (raw, no Adobe auth; an origin allow-list instead). It forwards only
read-only AEM Publish persisted queries (`/graphql/execute.json/…`) and experience
fragment `.model.json` requests under `/content/experience-fragments/` to HTTPS AEM
Cloud hosts. Clients pass `aemHost` as a query parameter and their token as an
`Authorization: Bearer` header (the legacy `aemToken` parameter still works). CORS is
allowed for HTTPS `*.github.io`, loopback previews and `PROXY_ALLOWED_ORIGINS`.

### Demo apps (`apps/`)

Served by the application CDN; `npm run build:wknd` builds them together.

| App | Folder | Path |
| --- | --- | --- |
| Landing page (saves the AEM connection, links to each app) | `apps/landing/` | `/index.html` |
| React | `apps/react-app/` | `/react-app` |
| Next.js (static export) | `apps/next-js/` | `/next-js` |
| Pure headless | `apps/pure-headless/` | `/pure-headless` |

All three read one browser-session connection (AEM host, token, GraphQL namespace,
proxy) saved on the landing page, from `apps/react-app/src/sessionConfig.js`
(re-exported by Next.js, copied into pure-headless by `apps/scripts/copy-session-config.cjs`).
On an `*.adobeio-static.net` deployment the proxy is the current origin plus
`/api/v1/web/aem/aem-cors-proxy`; localhost and other previews use the proxy of `AIO_RUNTIME_NAMESPACE`
(from `.env` or the CI environment, read at build time). Images load directly from AEM Publish. Each app has its own README
([react-app](./apps/react-app/README.md), [next-js](./apps/next-js/README.md),
[pure-headless](./apps/pure-headless/README.md)); run `npm ci` inside each app first.

## Register and preview

Register with `https://<AIO_RUNTIME_NAMESPACE>.adobeio-static.net/wkndheadless-extension.html`
and the **AEM CF Console** service. `/index.html` is the landing page, not the
extension.

Replace `<AIO_RUNTIME_NAMESPACE>` with the target workspace's configured namespace.
Pushes to `stage` deploy using the GitHub `STAGE` environment; pushes to `main`
use `PROD`. Register each environment's URL separately with the same service;
neither namespace is inferred from the branch or package name.

Deploy with `npm run deploy` (actions and web assets) or `npm run deploy:wknd`
(web assets only). Both extension pages and the demo apps must be uploaded as one
combined bundle because separate web deployments replace the shared CDN contents.

To preview locally, run `aio app run --extension aem/cf-console-admin/1` from the
repository root, accept the certificate at `https://localhost:9080`, then open the CF
Console with all three parameters before the `#`:

```text
https://experience.adobe.com/?devMode=true&ext=https%3A%2F%2Flocalhost%3A9080%2Fwkndheadless-extension.html&repo=<AEM_AUTHOR_HOST>#/@<TENANT>/aem/cf/admin/
```

Allow local-network access and pop-ups if the browser asks.

## Tests

`npm test` (root) runs `test/cf-console-header.test.js` and `test/aem-cors-proxy.test.js`.
`npm run test:wknd` runs the demo app tests.
