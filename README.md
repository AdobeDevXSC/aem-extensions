# 424GoldMagpie

An Adobe App Builder (Adobe I/O) project that hosts **AEM extensions**, the
Runtime actions they rely on, and the web apps one of them links to.

- [What is in this project](#what-is-in-this-project)
- [Who uses what](#who-uses-what)
- [Extension: WKND Headless (CF Console)](#extension-wknd-headless-cf-console)
- [Extension: PDF Accessibility Checker (Assets View)](#extension-pdf-accessibility-checker-assets-view)
- [Runtime actions](#runtime-actions)
- [Hosted web apps](#hosted-web-apps)
- [Configuration](#configuration)
- [Develop, test and deploy](#develop-test-and-deploy)
- [Registering an extension in AEM](#registering-an-extension-in-aem)
- [Repository layout](#repository-layout)

## What is in this project

| Part | Kind | Purpose |
| --- | --- | --- |
| **WKND Headless** | AEM extension (`aem/cf-console-admin/1`) | Adds a **WKND Headless** menu to the Content Fragments Console header that opens the WKND demo apps |
| **PDF Accessibility Checker** | AEM extension (`aem/assets/assetsview/1`) | Checks PDFs in AEM Assets with Adobe PDF Services, auto-tags failures, and reports the result on the asset |
| `check-pdf-accessibility`, `check-pdf-accessibility-worker` | Runtime actions | Back end of the PDF Accessibility Checker |
| `aem-cors-proxy` | Runtime action | Read-only CORS proxy used by the WKND demo apps |
| `react-app`, `next-js`, `pure-headless`, `landing` | Static web apps on the CDN (in `src/aem-cf-console-admin-1/apps/`) | WKND demo front ends and their landing page |

Both extensions are registered separately in AEM Extension Manager as Bring Your
Own (BYO) extensions. Deploying this project does **not** create or change those
registrations (see [Registering an extension in AEM](#registering-an-extension-in-aem)).

## Who uses what

| | WKND Headless | PDF Accessibility Checker |
| --- | --- | --- |
| **Extension point** | `aem/cf-console-admin/1` | `aem/assets/assetsview/1` |
| **AEM service to enable** | AEM CF Console | AEM Assets View (requires Assets Ultimate) |
| **Source** | `src/aem-cf-console-admin-1/` | `src/aem-assets-assetsview-1/` |
| **Page it registers** | `wkndheadless-extension.html` | `pdf-accessibility-extension.html` |
| **Runtime actions** | None of its own | `check-pdf-accessibility`, `check-pdf-accessibility-worker` |
| **Via the web apps it opens** | `aem-cors-proxy` | None |
| **Web assets** | Landing page, `react-app`, `next-js`, `pure-headless` (in `src/aem-cf-console-admin-1/apps/`, served from the same CDN) | Its own page and scripts only |
| **External services** | AEM Publish (GraphQL persisted queries, experience fragments), Experience Cloud (in-context editing) | Adobe PDF Services (Accessibility Checker and Auto-Tag), AEM Author (Assets HTTP API, upload API, tags) |
| **Secrets and variables** | `AEM_PUBLISH_HOST`, `PROXY_ALLOWED_ORIGINS` (proxy defaults, optional) | `PDF_SERVICES_CLIENT_ID`, `PDF_SERVICES_CLIENT_SECRET`, `AEM_ASSETS_HOST` (optional) |
| **Whose token is used** | The signed-in user's, passed to the demo app in the URL | The signed-in user's, for all AEM reads and writes |

Shared by both: the App Builder workspace, the root [app.config.yaml](./app.config.yaml),
the CDN origin (`https://102588-424goldmagpie.adobeio-static.net`), and the
Runtime namespace.

## Extension: WKND Headless (CF Console)

**What it does.** Adds a **WKND Headless** dropdown to the Content Fragments
Console header:

- **Preview** opens `https://102588-424goldmagpie.adobeio-static.net/?aemHost=…&imsToken=…` in a new tab (the WKND landing page).
- **In-Context Editing** opens the same app inside Universal Editor at `https://experience.adobe.com/#/@<imsOrg>/aem/editor/canvas/…`.

Both read `aemHost`, `auth.imsToken` and (for editing) `auth.imsOrg` from the
host's shared context on every click, URL-encode them, and show an error toast
if one is missing.

**What it uses.**

- No Runtime actions of its own. The app it opens (React, Next.js or pure-headless) calls `aem-cors-proxy` to read persisted queries and experience fragments from AEM Publish.
- The target app URL is hard-coded in `src/aem-cf-console-admin-1/web-src/src/extension.js`; change it there if you use another workspace.
- The WKND receiving app imports `aemHost` and `imsToken` into its session settings and immediately removes them from its own URL.

**Demo-only token handoff.** The links contain a bearer token. Use short-lived
demo tokens, and don't copy, log, bookmark or share the links. Removing the
parameters can't undo exposure in initial requests, server logs, browser
history, or Universal Editor's outer URL.

**Register it** with the URL `https://102588-424goldmagpie.adobeio-static.net/wkndheadless-extension.html`
and the **AEM CF Console** service. `/index.html` is the demo landing page, not
the extension; update any registration that still points to it.

**Preview locally.** Run `aio app run --extension aem/cf-console-admin/1`, accept
the certificate at `https://localhost:9080`, then open your CF Console with all
three parameters before the `#`:

```text
https://experience.adobe.com/?devMode=true&ext=https%3A%2F%2Flocalhost%3A9080%2Fwkndheadless-extension.html&repo=<AEM_AUTHOR_HOST>#/@<TENANT>/aem/cf/admin/
```

Allow local-network access and pop-ups if the browser asks. In-context editing
also needs a site set up for Universal Editor and the right AEM permissions.

## Extension: PDF Accessibility Checker (Assets View)

**What it does.** Adds **Check PDF accessibility** to the selection action bar
for one or more `.pdf` assets in Assets, Collections, Recent or Search, and a
**PDF accessibility** panel to the Details View. It is not offered for folders,
other file types, mixed selections or Trash. Checks are manual; nothing runs on
upload.

**What it uses.**

| Piece | Role |
| --- | --- |
| `check-pdf-accessibility` (web action) | Validates the request, creates the issues tag, records `checking` on the asset, starts the worker without waiting for it (`run`), returns saved status (`status`) and clears saved data (`clear`) |
| `check-pdf-accessibility-worker` (not a web action, 10-minute timeout, 512 MB) | Runs the whole workflow in the background |
| Adobe PDF Services | **Accessibility Checker** and **Auto-Tag** jobs |
| AEM Author | Assets HTTP API (metadata), direct binary upload (new versions), tag commands |

The extension only sends the author host, asset path and the user's token to the
action. The web action needs the `provide-api-key` annotation so it can start the
worker. The worker receives the token as an invocation parameter, so it appears in
that activation's record; restrict who can read activations in the workspace.

**Workflow** (entirely server side; closing the UI doesn't stop it):

1. Read the original PDF from AEM (must be `application/pdf` with a PDF header, at most 100 MiB).
2. Send it to the Accessibility Checker.
3. **No failures:** record `passed` or `needs-manual-check`. The PDF isn't modified.
4. **Any failure:** auto-tag it with Adobe PDF Services (once per run), then **in parallel** (a) save the tagged PDF to AEM as a **new version** and (b) re-check Acrobat's tagged output directly, without downloading it from AEM or uploading it again.
5. Wait for both, then record the final report and status. A failure in either branch records an error.

The new version is labeled `PDF accessibility auto-tag (Adobe PDF Services) <UTC timestamp>`
with a comment naming the tool, so it is easy to find in the version history.
Auto-tagging adds document structure but not alternative text, language or title,
so the re-check can still fail.

**Results on the asset.** Progress and results live in `jcr:content/metadata`
(unprefixed, because a custom namespace would need registering in AEM):

| Property | Meaning |
| --- | --- |
| `pdfAccessibilityStatus` | `checking` (includes auto-tagging, saving and re-checking), `passed`, `failed`, `needs-manual-check`, `error`; legacy `auto-tagging` and `auto-tagged` remain readable |
| `pdfAccessibilityFailed`, `…NeedsManualCheck`, `…Passed` | Rule counts from the latest check |
| `pdfAccessibilityStartedAt`, `…CheckedAt`, `…AutoTaggedAt` | ISO timestamps |
| `pdfAccessibilityError` | Why the last run failed |
| `pdfAccessibilityReport` | Adobe's report as JSON (up to 512 KB), so the panel can show it later |

**Tag.** Only `workflow:dam/accessibility-check/accessibility-issues-found`
("Accessibility Issues Found") is used. It is set when the final report has at
least one failed rule, and cleared when a new check starts, when a check has no
failures (including manual-check-only results), or on error. The web action
creates the tag and its parents if missing, which needs permission to create tags
under `/content/cq:tags/workflow`. Other tags are untouched. A run that stops
reporting for 15 minutes is shown as an error.

**Panel behavior.** Status is polled every 15 seconds; a status refresh button
reads it immediately. The panel shows the Failed / Manual check / Passed counts,
the report (downloadable as JSON), and Last checked / Auto-tagged timestamps. With
several PDFs selected, each has its own status and report, and **Check all** starts
them one request at a time, skipping any already running.

**Debug reset.** Open **About this check** to reveal **Clear check**. It deletes
every `pdfAccessibility*` property and the status tag references and verifies by
reading them back. It does not remove versions or change the PDF. It is blocked
while a check is running. It isn't an authorization boundary; the `clear`
operation needs the same login and AEM write access as a check.

**Permissions.** All AEM reads and writes use the signed-in user's token, so the
user needs write access to the asset. No AEM service credentials are used. No
token or secret is put in a URL.

**Author host.** The Assets UI sends the author origin it runs in, and the actions
accept only `https://author-*.adobeaemcloud.com`. Set `AEM_ASSETS_HOST` to pin
the checker to one author origin. Because the PDF Services credentials are yours,
anyone with an Adobe login can otherwise use your quota from their own AEM.

**Prerequisites.** [Assets View UI extensibility](https://developer.adobe.com/uix/docs/services/aem-assets-view/api/commons/)
requires Assets Ultimate and enablement by Adobe Customer Support. Add the AEM
Assets View service to the App Builder workspace and get
[PDF Services API credentials](https://developer.adobe.com/document-services/docs/overview/pdf-services-api/).

**Register it** with `https://102588-424goldmagpie.adobeio-static.net/pdf-accessibility-extension.html`
and the **AEM Assets View** service only (not Details View or Browse; the panel
is part of Assets View).

**Preview locally.** Deploy the actions first (the static dev server can't run the
POST endpoint; localhost previews call the actions on the hosted CDN), then:

```shell
aio app deploy --action aem/check-pdf-accessibility --action aem/check-pdf-accessibility-worker --no-web-assets --no-publish --no-log-forwarding-update
aio app run --extension aem/assets/assetsview/1 --no-actions
```

Trust the local certificate and open Assets View with `devMode=true` and
`ext.aem%2Fassets%2Fassetsview%2F1=https%3A%2F%2Flocalhost%3A9080%2Fpdf-accessibility-extension.html`
in the query string before `#`. Disable the registered extension while testing so it
isn't loaded twice. The page alone has no AEM session. See
[Adobe's local testing docs](https://developer.adobe.com/uix/docs/services/aem-assets-view/debug/).

**Limits and caveats.** Files over 100 MiB are rejected; a very large PDF that can't
finish inside the 10-minute worker limit shows as an error. PDF Services quota and
its data-retention policy apply to both jobs. **A completed check is not an
accessibility pass or compliance certification.** Automated checks cover only
machine-verifiable PDF/UA and WCAG requirements; review reading order, alternative
text and every manual-check item yourself. See
[Adobe's checker documentation](https://developer.adobe.com/document-services/docs/overview/pdf-services-api/howtos/pdf-accessibility-checker-api).

**Manual verification.** Run a check as an authorized user and confirm the report
and download. Select several PDFs and confirm separate status and report. Select a
JPEG, a folder or a mixed set and confirm the action is absent; a renamed non-PDF
must be rejected by the server; a password-protected PDF must show an error, not a
pass.

## Runtime actions

Each extension declares its own actions in its `ext.config.yaml`
(`runtimeManifest`, with `actions: actions` beside it). Both use the Runtime package
`aem` (Node.js 22), so URLs stay `/api/v1/web/aem/<action>`, and the checker
starts its worker as `aem/check-pdf-accessibility-worker`: keep the package name.

| Action | Source | Web | Auth | Used by | Inputs |
| --- | --- | --- | --- | --- | --- |
| `check-pdf-accessibility` | `src/aem-assets-assetsview-1/actions/` | yes | Adobe IMS | PDF Accessibility Checker | `AEM_ASSETS_HOST` (optional) |
| `check-pdf-accessibility-worker` | `src/aem-assets-assetsview-1/actions/` | no (invoked by the action above; 10-minute timeout) | none (invoked internally) | PDF Accessibility Checker | `AEM_ASSETS_HOST` (optional), `PDF_SERVICES_CLIENT_ID`, `PDF_SERVICES_CLIENT_SECRET` |
| `aem-cors-proxy` | `src/aem-cf-console-admin-1/actions/` | yes (raw) | none (origin allow-list instead) | WKND demo apps | `AEM_PUBLISH_HOST`, `PROXY_ALLOWED_ORIGINS` |

**`aem-cors-proxy`** forwards only read-only AEM Publish persisted queries
(`/graphql/execute.json/…`) and experience fragment `.model.json` requests
under `/content/experience-fragments/` to HTTPS AEM Cloud hosts. Clients pass
`aemHost` as a query parameter and their token as an `Authorization: Bearer`
header (the legacy `aemToken` query parameter still works but shouldn't be used).
CORS is allowed for HTTPS `*.github.io`, loopback previews and `PROXY_ALLOWED_ORIGINS`.

## Hosted web apps

The WKND demo apps live inside the extension that opens them, in
[`src/aem-cf-console-admin-1/apps/`](./src/aem-cf-console-admin-1/apps/). The
application's CDN (the landing page plus the built apps in
`dist/application/web-prod/`) serves the pages the WKND Headless extension opens.
`npm run build:wknd`
([build-wknd.cjs](./src/aem-cf-console-admin-1/apps/scripts/build-wknd.cjs))
builds them together.

| App | Folder (under `src/aem-cf-console-admin-1/apps/`) | Path |
| --- | --- | --- |
| Landing page (configures the AEM connection, links to each app) | `landing/` | `/index.html` |
| React demo | `react-app/` | `/react-app` |
| Next.js demo (static export) | `next-js/` | `/next-js` |
| Pure headless demo | `pure-headless/` | `/pure-headless` |

All three read one browser-session connection (AEM host, token, GraphQL namespace,
proxy) saved on the landing page, from `react-app/src/sessionConfig.js` (re-exported
by Next.js and copied into pure-headless by
[copy-session-config.cjs](./src/aem-cf-console-admin-1/apps/scripts/copy-session-config.cjs)). On an
`*.adobeio-static.net` deployment the proxy URL is the current origin plus
`/api/v1/web/aem/aem-cors-proxy`; localhost and other previews use the hosted
demo proxy. Images load directly from AEM Publish. See each app's own README
for details: [react-app](./src/aem-cf-console-admin-1/apps/react-app/README.md),
[next-js](./src/aem-cf-console-admin-1/apps/next-js/README.md),
[pure-headless](./src/aem-cf-console-admin-1/apps/pure-headless/README.md).
Install each with `npm ci` inside its folder.

## Configuration

Local values go in the git-ignored `.env` (generate the Runtime part with
`aio app use`). For CI, the same names are set on the GitHub environment
(`PROD` or `STAGE`).

| Name | GitHub | Required | Used by |
| --- | --- | --- | --- |
| `AIO_RUNTIME_AUTH`, `AIO_RUNTIME_NAMESPACE`, `AIO_RUNTIME_APIHOST` | Secret / variables | Yes | Deploying |
| `CLIENTID`, `CLIENTSECRET`, `TECHNICALACCID`, `TECHNICALACCEMAIL`, `IMSORGID`, `SCOPES` | Secret / variables | Yes (CI) | Deploying |
| `PDF_SERVICES_CLIENT_ID`, `PDF_SERVICES_CLIENT_SECRET` | Secrets | For the PDF checker | `check-pdf-accessibility-worker` |
| `AEM_ASSETS_HOST` | Variable | Optional | PDF checker: pin to one author origin |
| `AEM_PUBLISH_HOST` | Variable | Optional | `aem-cors-proxy` default host |
| `PROXY_ALLOWED_ORIGINS` | Variable | Optional | `aem-cors-proxy` extra CORS origins |

```bash
# .env: never commit
AIO_RUNTIME_AUTH=
AIO_RUNTIME_NAMESPACE=
PDF_SERVICES_CLIENT_ID=
PDF_SERVICES_CLIENT_SECRET=
# AEM_ASSETS_HOST=   optional pin
```

[app.config.yaml](./app.config.yaml) includes both extension configs and defines the
landing-page application. Each extension's `ext.config.yaml` maps these names to its
action inputs. Action dependencies live in the root `package.json`.

## Develop, test and deploy

```shell
npm ci
npm test                 # extension and action unit tests (Jest)
npm run test:wknd        # react-app and pure-headless tests
npm run lint
npm run build:wknd       # build the demo apps and landing page
```

| Task | Command |
| --- | --- |
| Run everything locally | `aio app run` (served at `https://localhost:9080`; actions run on Runtime) |
| Run one extension | `aio app run --extension aem/cf-console-admin/1` or `--extension aem/assets/assetsview/1 --no-actions` |
| Deploy everything | `aio app deploy` |
| Deploy web assets only | `npm run deploy:wknd` (cannot install or update actions) |
| Deploy only the proxy | `aio app deploy --action aem/aem-cors-proxy --no-web-assets --no-publish --no-log-forwarding-update` |
| Undeploy | `aio app undeploy` |

**CI.** [Deploy App Builder to PROD](./.github/workflows/deploy_prod.yml) runs on
every push to `main` and on **Run workflow**, in the `PROD` environment: it
validates the settings above, installs dependencies, runs the unit tests, then
builds and deploys all actions and web assets. Deployments are serialized and use
Runtime credentials directly (no `.env`). It does not publish to Exchange or change
log forwarding. The stage workflow is manual-only and needs its own `STAGE`
secrets. Pull requests run the tests.

**Redeploying a published app.** A published app in the Production workspace
can't be deployed until an enterprise organization administrator revokes it in the
Adobe Exchange Manage panel; republish and re-approve it afterwards.

## Registering an extension in AEM

In AEM Extension Manager, add a **Bring Your Own extension** and give it the
extension page URL, a name, a description, a support email and the supported
service from the table below. Enable it for the intended environment. Deployment
never does this for you, and a changed URL needs the registration edited too.

| Extension | Extension URL | Supported service |
| --- | --- | --- |
| WKND Headless | `https://102588-424goldmagpie.adobeio-static.net/wkndheadless-extension.html` | AEM CF Console |
| PDF Accessibility Checker | `https://102588-424goldmagpie.adobeio-static.net/pdf-accessibility-extension.html` | AEM Assets View |

## Repository layout

```text
app.config.yaml                  Includes both extensions; defines the landing-page application
src/aem-cf-console-admin-1/      WKND Headless extension
  ext.config.yaml                Extension config and its action manifest
  actions/aem-cors-proxy/        Read-only CORS proxy for the demo apps
  web-src/                       Extension page (wkndheadless-extension.html)
  apps/                          Everything the extension opens
    landing/                     Landing page served at /index.html
    react-app/  next-js/  pure-headless/   WKND demo apps
    scripts/                     build-wknd.cjs, copy-session-config.cjs
src/aem-assets-assetsview-1/     PDF Accessibility Checker extension
  ext.config.yaml                Extension config and its action manifest
  actions/                       check-pdf-accessibility, check-pdf-accessibility-worker, utils.js
  web-src/                       Extension page (pdf-accessibility-extension.html)
test/                            Jest unit tests
web-src/                         Legacy standalone assets browser (not served by the application CDN; its optional list-aem-assets action was removed)
.github/workflows/               deploy_prod.yml, deploy_stage.yml, pr_test.yml
```
