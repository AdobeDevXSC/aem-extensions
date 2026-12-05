# 424GoldMagpie

An Adobe App Builder project for AEM as a Cloud Service. It contains **two AEM
extensions**, the Runtime actions behind them, and three WKND demo front ends.

## AEM extensions

| Extension | Extension point | Where it appears in AEM | Entry page | Runtime actions | Docs |
| --- | --- | --- | --- | --- | --- |
| **WKND Headless** | `aem/cf-console-admin/1` | A **WKND Headless** dropdown (Preview, In-Context Editing) in the Content Fragments Console header | `wkndheadless-extension.html` | None | [Details](#wknd-headless-cf-console-extension) |
| **PDF Accessibility Checker** | `aem/assets/assetsview/1` | **Check PDF accessibility** in the Assets View selection action bar, and a **PDF accessibility** panel in the Details View | `pdf-accessibility-extension.html` | `check-pdf-accessibility`, `check-pdf-accessibility-worker` | [Details](#pdf-accessibility-checker-assets-view-extension) |

Each extension lives in its own `src/` folder (`src/aem-cf-console-admin-1/` and
`src/aem-assets-assetsview-1/`) and is registered separately in AEM Extension
Manager as a Bring Your Own extension. Deploying files does not create or update
those registrations. Both are listed in the root [app.config.yaml](./app.config.yaml),
and `aio app deploy` builds and deploys both along with all Runtime actions.

The project also contains the [WKND demo apps](#wknd-demo-apps) that the first
extension links to, plus a [CORS proxy](#aem-demo-cors-proxy) action they share.

## WKND demo apps

### WKND React and Next.js apps

The WKND apps have moved into [react-app/](./react-app/) and
[next-js/](./next-js/). Both use the existing AEM proxy, one landing page, and
one browser-session connection. Install dependencies in each app with `npm ci`.

```shell
npm run build:wknd
npm run test:wknd
npm run deploy:wknd
```

Open [the hosted landing page](https://102588-424goldmagpie.adobeio-static.net/index.html)
to configure AEM, then open either app card in the same tab.
The shared landing source is [landing/index.html](./landing/index.html), the
combined build is [scripts/build-wknd.cjs](./scripts/build-wknd.cjs), and
generated CDN assets are in `dist/application/web-prod/`. The root
[app.config.yaml](./app.config.yaml) owns both apps' deployment. React's existing
`build:app-builder` and `deploy:app-builder` commands are aliases to the root.
The deployment uploads the combined apps and extension web assets, leaving
Runtime actions and extension publication unchanged. The application's
custom build hook also uses the combined build for regular root deployments.
The former standalone assets-browser source remains in `web-src`, but the
application CDN now serves these two demos instead.

Both apps use one session/transport module at
`react-app/src/sessionConfig.js`, re-exported by Next.js. Keeping that browser
source inside React's `src` avoids Create React App's external-source restriction
without copying files or changing bundlers. SDK options are shared; each request
still reads the current session, so clearing settings or changing tokens takes
effect immediately.

On an `https://*.adobeio-static.net` deployment, the proxy URL uses the current
origin and `/api/v1/web/aem/aem-cors-proxy`, so a new workspace does not require
editing either app. Localhost and other previews continue using the existing
hosted demo proxy. Images still load directly from AEM Publish; proxy forwarding,
allowed upstream hosts, and authentication are unchanged.

### Pure headless app

[pure-headless/](./pure-headless/) is migrated from
[lamontacrook/aem-pure-headless](https://github.com/lamontacrook/aem-pure-headless)
and restructured like react-app: an `api/` client with custom hooks
(`usePersistedQueries.js`) that call the persisted queries, and components that
only render what the hooks return. It reads the same browser-session connection
(AEM host, token, GraphQL namespace, proxy) saved on the landing page, runs its
persisted queries as `<namespace>/<name>` through the proxy, reads experience
fragment pages through the proxy too, and serves images from the Publish host.
It has no settings page of its own; the optional `project`, `version` and
`placeholdersExtensionURL` values are read from `localStorage`.

The shared `react-app/src/sessionConfig.js` is copied to the ignored
`pure-headless/public/session-config.js` by
[scripts/copy-session-config.cjs](./scripts/copy-session-config.cjs) before each
build, test run or `npm start`. The app uses `HashRouter` so deep links work on
the static CDN, and is built to `/pure-headless` by `npm run build:wknd`.
Install with `npm ci` in that folder; for local `npm start`, open it once with
`?aemHost=<host>&imsToken=<token>` to import a connection. Its tests run with
`npm run test:wknd`. [pure-headless/gql/](./pure-headless/gql/) holds the
persisted query definitions the app expects under the namespace.

Like React and Next.js, pure-headless serves original image assets from AEM
Publish using their `_path`, without WebP transforms or generated rendition
URLs. This applies to heroes, cards, logos, author portraits, and tab backgrounds.
Older persisted queries returning only `_authorUrl` or `_publishUrl` remain
supported; the query definitions in `pure-headless/gql/` now request `_path`.

The default pure-headless screen and adventure queries are
`wknd-shared/gql-demo-screen` and `wknd-shared/gql-demo-adventure`. Their AEM
nodes live under `/conf/wknd-shared/settings/graphql/persistentQueries`.
The optional `version=v2` screen mode still uses `gql-demo-screen-v3`, and
the legacy `rda=v1` adventure mode still uses `gql-demo-adventure-v1`.

Adventure grids use responsive three-, two-, and single-column layouts, with
fully linked image cards, activity badges, and trip details. Hover effects respect
the browser's reduced-motion preference, and keyboard focus is visibly outlined.

Adventure detail pages share a responsive hero, trip-facts panel, and readable
Overview, Itinerary, and What to Bring sections. All values and imagery come
from the adventure and configuration fragments; missing facts and empty
sections are omitted. These styles are scoped to adventure details and do not
change the shared teaser's appearance on other screens.

The footer works like the header. Its logo is the configuration's `siteLogo`, its
copyright line the configuration's `copyright` field, and its links the same
screens as the header's, from the `gql-demo-navigation` persisted query.

## Setup

- Populate the `.env` file in the project root and fill it as shown [below](#env)

## Local Dev

- `aio app run` to start your local Dev server
- App will run on `localhost:9080` by default

By default the UI will be served locally but actions will be deployed and served from Adobe I/O Runtime. To run your actions locally use the `aio app dev` option.

For more information on the difference between `aio app run` and `aio app dev`, see [here](https://developer.adobe.com/app-builder/docs/guides/development/#aio-app-dev-vs-aio-app-run)

## Test & Coverage

- Run `aio app test` to run unit tests for ui and actions
- Run `aio app test --e2e` to run e2e tests
- Run `npm run test:wknd` for both frontends, including shared session/transport tests
- Run `npm test -- --runInBand test/aem-cors-proxy.test.js` for the proxy

## Deploy & Cleanup

- `aio app deploy` to build and deploy all actions on Runtime and static files to CDN
- `aio app undeploy` to undeploy the app

### GitHub Actions production deployment

[Deploy App Builder to PROD](./.github/workflows/deploy_prod.yml) runs on pushes
to `main` and through the Actions **Run workflow** button. Its deployment job
uses the GitHub environment named `PROD`. Configure that environment with:

- Required secret: `AIO_RUNTIME_AUTH`.
- Optional secret: `SERVICE_API_KEY`, the default API key used by the
  `publish-events` action. Without it, callers must supply `apiKey` when invoking
  that action; deployment still proceeds with a warning.
- Variables: `AIO_RUNTIME_NAMESPACE` and `AIO_RUNTIME_APIHOST`
  (`https://adobeioruntime.net`).
- Optional variables: `AEM_PUBLISH_HOST` and `PROXY_ALLOWED_ORIGINS` for the
  proxy's default host and additional allowed origins.

The workflow validates required settings, installs root and frontend
dependencies, runs unit tests, and builds and deploys all Runtime actions and
web assets, including the WKND landing page, both apps, and both extensions' pages.
Deployments are serialized. It uses Runtime credentials directly without
writing or committing `.env`; an `ENV` secret is not needed.

Deployment does not publish extension registrations to Exchange or change log
forwarding. Existing BYO extension registrations remain unchanged. Configure
required reviewers and deployment branch restrictions on `PROD` if production
deployments need approval. The older stage workflow is now manual-only and
still requires its separate stage secrets.

The PDF accessibility worker also needs the `PDF_SERVICES_CLIENT_ID` and
`PDF_SERVICES_CLIENT_SECRET` secrets in each GitHub environment used for
deployment (see
[the checker's configuration](#pdf-accessibility-checker-assets-view-extension)).

A published App Builder app in the Production workspace cannot be redeployed until
an enterprise organization administrator revokes it in the Adobe Exchange Manage
panel; republish it afterwards.

## AEM extensions in detail

### PDF Accessibility Checker (Assets View extension)

The `aem/assets/assetsview/1` extension adds **Check PDF accessibility**
to the selection action bar for one or more `.pdf` assets in Assets, Collections,
Recent, or Search, and a **PDF accessibility** panel to the Details View side rail.
It does not appear in the action bar for folders, other file types, mixed
selections, or Trash; the panel says it is for PDFs only on other assets.
The WKND Headless extension is separate and unchanged.

Checks are manual: nothing runs automatically on upload. The extension only sends
the author host, asset path and the signed-in user's token to the Runtime action
(through the Assets View SDK); the action does all the work. Clicking **Check
accessibility** (in the dialog or the panel) starts a **background** check, because
checking and auto-tagging can take longer than a web request can wait (about 60
seconds). The extension polls the status every **15 seconds**, and a **Check
status** button refreshes it immediately. Closing the dialog or panel does not stop
the check; reopen the panel later to see where it is.
Completed checks show a **Last checked** timestamp bubble in local time, with
**Check again** below the status above the report.
When present, the **Auto-tagged** timestamp appears in its own bubble.
Unchecked PDFs show **Not checked yet**, with **Check accessibility** below.
When multiple PDFs are selected, the dialog lists each asset's filename, status,
report and download separately. **Check all** submits one start request at a time,
skips PDFs already running, and shows individual errors without stopping the rest.
Workers run in the background independently; sequential submission does not limit
the number of active workers. Closing the dialog stops submissions that have not
yet been sent, but does not stop checks already started. Reopen the selection to
read saved results. Reports start collapsed for multiple PDFs.

Two Runtime actions are involved:

| Action | Role |
| --- | --- |
| `aem/check-pdf-accessibility` (web) | Validates the request, creates the issues tag and missing parents, records progress in metadata, starts the worker without waiting for it (`run`), reports saved status (`status`), and clears saved check data for debugging (`clear`) |
| `aem/check-pdf-accessibility-worker` (not a web action, 10-minute timeout) | Sends the original PDF to **Adobe PDF Services Accessibility Checker**, auto-tags on failure, saves the new version, and records progress on the asset |

The web action needs the `provide-api-key` annotation so it can start the worker.
The worker receives the user's token as an invocation parameter, so it appears in
that activation's record: restrict who can read activations in the workspace.

**Progress and results** are stored in the asset's metadata, not progress or
completion tags. Only **Accessibility Issues Found** is used under
`workflow:dam/accessibility-check`; the web action creates it if missing
(and its parents) before starting work, which needs permission to create
tags under `/content/cq:tags/workflow`:

| Tag | Meaning |
| --- | --- |
| `.../accessibility-issues-found` | The tagged PDF still failed the accessibility re-check |

The issues tag is cleared when a new check starts, after a check with no failures
(including results needing manual review), or if a run errors. Its other tags are
untouched. Retired `check-in-progress` and `check-completed` references are removed
from assets when their state is written; those taxonomy tags are no longer created
or assigned and can be deleted manually in AEM after both actions are redeployed.
A run that stops
reporting for 15 minutes is shown as an error, so the panel never waits forever.

Details are recorded in `jcr:content/metadata`:

| Property | Meaning |
| --- | --- |
| `pdfAccessibilityStatus` | `checking` (includes auto-tagging, saving and re-checking), `passed`, `failed`, `needs-manual-check`, or `error`; legacy `auto-tagging` and `auto-tagged` results remain readable |
| `pdfAccessibilityFailed`, `pdfAccessibilityNeedsManualCheck`, `pdfAccessibilityPassed` | Rule counts from the last check, including the tagged PDF's re-check when auto-tagged |
| `pdfAccessibilityStartedAt`, `pdfAccessibilityCheckedAt`, `pdfAccessibilityAutoTaggedAt` | ISO timestamps |
| `pdfAccessibilityError` | Why the last run failed |
| `pdfAccessibilityReport` | The Adobe report as JSON (up to 512 KB), so the panel can show it after a background run |

The properties are unprefixed because a custom namespace would need to be
registered in AEM first.

**If the check fails**, the same run auto-tags the PDF with **Adobe PDF Services
Auto-Tag** and saves it to AEM as a **new version** (`createVersion`); earlier
versions remain in the version history. The new version is labeled
`PDF accessibility auto-tag (Adobe PDF Services) <UTC timestamp>` so it is easy to
identify. Saving the new version and **re-checking**
the tagged PDF run in parallel on the server. The re-check uses the tagged asset
returned by Acrobat directly, without downloading it from AEM or uploading it to
Acrobat again. The worker waits for both operations before recording the final
report and outcome; a failure in either operation records an error. The entire
flow continues if the UI is closed after submission and has a 10-minute limit.
The PDF is auto-tagged at most once per run, even if the re-check still fails.
PDFs that only need manual review, or pass, are never modified. Auto-tagging adds
document structure but does not write alternative text, language, or title, so a
re-check may still fail.

The action verifies both `application/pdf` and a PDF file header before uploading
and before saving a tagged file. Files larger than 100 MiB are rejected. Adobe
processing and API usage/quota apply to both checking and auto-tagging; PDFs and
reports are subject to Adobe PDF Services' data-retention policy.

**Prerequisites:** [Assets View UI extensibility](https://developer.adobe.com/uix/docs/services/aem-assets-view/api/commons/)
requires **Assets Ultimate** and enablement by Adobe Customer Support. Add the
AEM Assets View extension service to the App Builder workspace and obtain
[PDF Services API credentials](https://developer.adobe.com/document-services/docs/overview/pdf-services-api/).

Set these deployment environment variables (in the local ignored `.env`, or
the GitHub `PROD` environment):

| Variable | GitHub configuration | Purpose |
| --- | --- | --- |
| `AEM_ASSETS_HOST` | Variable (optional) | Pins the checker to one author origin, e.g. `https://author-p123-e456.adobeaemcloud.com`. Leave it unset so the extension works from any AEM Cloud author the user opens it in |
| `PDF_SERVICES_CLIENT_ID` | Secret | PDF Services client ID |
| `PDF_SERVICES_CLIENT_SECRET` | Secret | PDF Services client secret |

These are server-side Runtime inputs, not browser settings (the PDF Services
credentials are used only by the worker). The Assets UI sends the author origin it
runs in, and the actions accept only an `https://author-*.adobeaemcloud.com`
origin; if `AEM_ASSETS_HOST` is set, the request must match it exactly. Without
the credentials the check records a configuration error on
the asset and the panel shows it; existing apps continue to work. Because the PDF
Services credentials are yours, anyone with an Adobe login who can reach the
action can use your quota from their own AEM; set `AEM_ASSETS_HOST` to restrict it
to your author. All AEM reads and
writes (original PDF, new version, metadata, tags) use the signed-in user's token and
permissions, so the user needs write access to the asset; no service credentials
are used. If a very large tagged PDF cannot finish within the worker's timeout, the
run is shown as an error. No token or secret is placed in a URL.

```shell
npm ci
npm test -- --runInBand test/pdf-accessibility-action.test.js test/pdf-accessibility-worker.test.js test/assets-pdf-extension.test.js
npm run build:assets-extension
aio app deploy --extension application --no-publish --no-log-forwarding-update
```

The combined application build includes both extensions. **Deploy the Runtime
actions too**: `npm run deploy:wknd` is web-only and cannot install or update the
checker actions. Deployment does not register or publish extensions for you.
In AEM Extension Manager, register the Assets View extension using:

```text
https://<your-app-builder-static-host>/pdf-accessibility-extension.html
```

Use the same application CDN origin for the extension and Runtime action so
`/api/v1/web/aem/check-pdf-accessibility` resolves correctly. Localhost previews
call the checker on `https://102588-424goldmagpie.adobeio-static.net`, matching
the other apps' hosted preview backend; the static dev server cannot run this
POST endpoint. Deploy only the checker actions with:

```shell
aio app deploy --action aem/check-pdf-accessibility --action aem/check-pdf-accessibility-worker --no-web-assets --no-publish --no-log-forwarding-update
aio app run --extension aem/assets/assetsview/1 --no-actions
```

Trust the local HTTPS development certificate, then open Assets View with
`devMode=true` and
`ext.aem%2Fassets%2Fassetsview%2F1=https%3A%2F%2Flocalhost%3A9080%2Fpdf-accessibility-extension.html`
in the query string before `#`. Disable the registered extension for the test
environment to avoid loading it twice. Opening the extension page alone does
not provide an AEM session. See [Adobe's local testing documentation](https://developer.adobe.com/uix/docs/services/aem-assets-view/debug/).

**Debug reset:** in local previews or hosted builds, open **About this check**
to reveal **Clear check** for each selected PDF. It deletes every `pdfAccessibility*`
metadata property and the accessibility status tag references, including retired
progress/completion tags, then returns the UI to **Not checked yet**. Other metadata,
tags, the PDF binary and version history are unchanged. Reset is blocked while a
check is running, both in the UI and by the web action. Property deletion is verified
by reading the metadata back; failures are shown, not reported as a successful reset.
The controls are tucked inside the collapsed information section, not protected by an
authorization boundary. The `clear` API requires the same authenticated user and AEM
write permissions as checking. Deploy the updated web action before using this feature.

**Verification:** select a PDF and run the check with an authorized account;
confirm the report and download work. Select multiple PDFs and confirm each has
its own status and report; **Check all** should skip checks already in progress
and surface per-asset errors. Select a JPEG, a folder,
or a mixed selection and confirm the action is absent. A renamed non-PDF must
be rejected by the server. Check an inaccessible or password-protected PDF and
confirm an error is shown instead of a pass. These host/service checks require
an enabled AEM tenant and real PDF Services credentials.

Automated checks cover only machine-verifiable PDF/UA and WCAG requirements.
**A completed job is not an accessibility pass or compliance certification.**
Manually review reading order, meaningful alternative text, and all report items
requiring human checks. See [Adobe's checker documentation](https://developer.adobe.com/document-services/docs/overview/pdf-services-api/howtos/pdf-accessibility-checker-api).

### WKND Headless CF Console extension

Use this **Extension URL** in AEM Extension Manager's Bring Your Own extension form
(supported service: **AEM CF Console**):

```text
https://102588-424goldmagpie.adobeio-static.net/wkndheadless-extension.html
```

`/index.html` remains the React/Next.js demo landing page. The combined build
includes the extension page and its bundled scripts, so `npm run deploy:wknd`
preserves all three entry points. Update existing BYO registrations that still
point at `/index.html`; deploying files does not edit Extension Manager settings.

The `aem/cf-console-admin/1` extension adds a **WKND Headless** dropdown:

- **Preview** opens `https://102588-424goldmagpie.adobeio-static.net/?aemHost={encodedHost}&imsToken={encodedToken}` in a new tab.
- **In-Context Editing** opens `https://experience.adobe.com/#/@{encodedImsOrg}/aem/editor/canvas/102588-424goldmagpie.adobeio-static.net/?aemHost={encodedHost}&imsToken={encodedToken}` in a new tab. The parameters belong to the embedded app URL, not the Experience Cloud query string.

Both options read `aemHost` and `auth.imsToken` from the current UIX shared context on every click. Editing also reads `auth.imsOrg`, including its `@AdobeOrg` suffix. URL values are encoded; missing required context produces an error toast instead of opening a tab.

**Demo-only token handoff:** These URLs contain a bearer token. Use short-lived demo tokens only and do not copy, log, bookmark, or share the links. The WKND receiving app imports `aemHost` and `imsToken` into its existing repository-scoped session settings and immediately removes those parameters from its own URL, including on invalid input. This cannot undo exposure in initial requests, server logs, browser history, or Universal Editor's outer URL. API requests still send the token in the Authorization header. Deploy the updated receiving app before using these links; the previously deployed app does not import URL parameters.

**Organization routing:** Live browser verification confirmed that Experience Cloud accepts the IMS organization ID in the `#/@.../` route and normalizes it to the matching tenant. No tenant lookup, hardcoded mapping, or Shell SDK connection in the extension is needed. The ID is read on each click so the link uses the console's current organization rather than a display name or a previously cached value.

The extension lives in `src/aem-cf-console-admin-1/`. Its `view` operation
references `wkndheadless-extension.html`. Runtime actions are unchanged.

```shell
npm install
npm test -- --runInBand test/cf-console-header.test.js
npm run build:extension
aio app run --extension aem/cf-console-admin/1
```

In the Adobe Developer Console, ensure this App Builder workspace includes the **AEM Content Fragments Console** extension service. Opening the extension page by itself does not render the host's header.

For local preview:

1. Open `https://localhost:9080` in the same browser and accept the local development certificate.
2. Open your CF Console URL with **all three** query parameters: `devMode=true`, `ext=https://localhost:9080/wkndheadless-extension.html`, and `repo=<AEM_AUTHOR_HOST>`, before the `#`:

   ```text
   https://experience.adobe.com/?devMode=true&ext=https%3A%2F%2Flocalhost%3A9080%2Fwkndheadless-extension.html&repo=<AEM_AUTHOR_HOST>#/@<TENANT>/aem/cf/admin/
   ```

3. Allow local-network access if the browser prompts, then reload the console. The generic Experience Cloud custom-app link printed by `aio app run` is not the CF Console preview URL.

`devMode=true` is required to allow localhost extension resources in the production Experience Cloud environment. Alternatively, use AEM Extension Manager's preview/test workflow.

Deploy the shared CDN with `npm run deploy:wknd` to keep the extension and both
apps together. Enable the extension for the intended organization through AEM
Extension Manager using its dedicated URL above. This web-only deployment does
not publish or update an Exchange registration. Allow pop-ups for the
console/extension if the browser blocks new tabs. Editing also requires a site
configured for Universal Editor and the appropriate AEM permissions.

## AEM demo CORS proxy

The `aem/aem-cors-proxy` action allows HTTPS `*.github.io` origins and HTTP/HTTPS loopback previews (`localhost`, `127.0.0.1`, and `[::1]`) without per-fork configuration. `PROXY_ALLOWED_ORIGINS` can add explicit custom origins.

Clients supply `aemHost` as a query parameter and their temporary AEM token as an `Authorization: Bearer` header. The legacy `aemToken` query parameter remains supported for older clients, but new clients should not put tokens in URLs. The action allows only read-only persisted-query requests and experience fragment `.model.json` requests (under `/content/experience-fragments/`) to HTTPS AEM Cloud hosts.

The `web-custom-options: true` annotation enables the action's preflight handler. `OPTIONS` requests do not require an AEM host or token and include CORS permission for `Authorization`; actual responses and upstream errors include the allowed origin too.

Validate and deploy only the proxy:

```shell
npm test -- --runInBand test/aem-cors-proxy.test.js
npx --no-install eslint actions/aem-cors-proxy/index.js test/aem-cors-proxy.test.js
aio app deploy --action aem/aem-cors-proxy --no-web-assets --no-publish --no-log-forwarding-update
```

## Project configuration

### `.env`

You can generate this file using the command `aio app use`. 

```bash
# This file must **not** be committed to source control

## please provide your Adobe I/O Runtime credentials
# AIO_RUNTIME_AUTH=
# AIO_RUNTIME_NAMESPACE=

## PDF Accessibility Checker (see its section for details)
# AEM_ASSETS_HOST=   (optional: pins the PDF checker to one author origin)
# PDF_SERVICES_CLIENT_ID=
# PDF_SERVICES_CLIENT_SECRET=
```

### `app.config.yaml`

- Main configuration file that defines an application's implementation. 
- More information on this file, application configuration, and extension configuration 
  can be found [here](https://developer.adobe.com/app-builder/docs/guides/configuration/#appconfigyaml)

#### Action Dependencies

- You have two options to resolve your actions' dependencies:

  1. **Packaged action file**: Add your action's dependencies to the root
   `package.json` and install them using `npm install`. Then set the `function`
   field in `app.config.yaml` to point to the **entry file** of your action
   folder. We will use `webpack` to package your code and dependencies into a
   single minified js file. The action will then be deployed as a single file.
   Use this method if you want to reduce the size of your actions.

  2. **Zipped action folder**: In the folder containing the action code add a
     `package.json` with the action's dependencies. Then set the `function`
     field in `app.config.yaml` to point to the **folder** of that action. We will
     install the required dependencies within that directory and zip the folder
     before deploying it as a zipped action. Use this method if you want to keep
     your action's dependencies separated.

## Debugging in VS Code

While running your local server (`aio app dev`), both UI and actions can be debugged. To do so follow the instructions [here](https://developer.adobe.com/app-builder/docs/guides/development/#debugging)

## Typescript support for UI

To use typescript use `.tsx` extension for react components and add a `tsconfig.json` 
and make sure you have the below config added
```
 {
  "compilerOptions": {
      "jsx": "react"
    }
  } 
```
