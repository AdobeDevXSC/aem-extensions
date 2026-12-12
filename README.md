# AEM Extensions

An Adobe App Builder project that hosts two **AEM extensions**, their Runtime
actions and web apps, and a backend-only **Workfront proxy**.

| Extension | Where it shows up in AEM | Docs |
| --- | --- | --- |
| **WKND Headless** | A **WKND Headless** menu in the Content Fragments Console header (Preview, In-Context Editing) | [src/aem-cf-console-admin-1](./src/aem-cf-console-admin-1/README.md) |
| **PDF Accessibility Checker** | **Check PDF accessibility** in the Assets View action bar, plus a **PDF accessibility** panel in the Details View | [src/aem-assets-assetsview-1](./src/aem-assets-assetsview-1/README.md) |

Each extension lives in its own folder under `src/` with its page, its Runtime
actions and its config. Start with the README of the extension you care about.
The standalone Workfront component lives in [src/workfront](./src/workfront/README.md).

## Who uses what

### WKND Headless

- **Extension point:** `aem/cf-console-admin/1`, service **AEM CF Console**
- **Extension page:** `wkndheadless-extension.html`
- **Runtime actions:** `aem-cors-proxy`, used by the apps the menu opens
- **Web apps:** `landing`, `react-app`, `next-js`, `pure-headless`
- **External services:** AEM Publish, Experience Cloud
- **Configuration:** `AEM_PUBLISH_HOST` and `PROXY_ALLOWED_ORIGINS`, both optional

### PDF Accessibility Checker

- **Extension point:** `aem/assets/assetsview/1`, service **AEM Assets View**
- **Extension page:** `pdf-accessibility-extension.html`
- **Runtime actions:** `check-pdf-accessibility`, `check-pdf-accessibility-worker`
- **Web apps:** none
- **External services:** Adobe PDF Services, AEM Author
- **Configuration:** `PDF_SERVICES_CLIENT_ID` and `PDF_SERVICES_CLIENT_SECRET`; `AEM_ASSETS_HOST` is optional

### Workfront proxy

- **Extension point:** none; backend for the externally hosted Experience Workspace plugin
- **Runtime action:** `workfront/proxy`
- **Web apps:** none; the plugin remains in `aem-apps`
- **External services:** Workfront, using the author's IMS bearer token
- **Configuration:** `WORKFRONT_ORIGIN` and `WORKFRONT_ALLOWED_ORIGINS`, both required
- **Setup and plugin configuration:** [src/workfront](./src/workfront/README.md)

### Shared

Within each deployment, both share the App Builder workspace, the Runtime package
`aem`, and the CDN origin `https://<AIO_RUNTIME_NAMESPACE>.adobeio-static.net`.
Replace `<AIO_RUNTIME_NAMESPACE>` with the namespace configured for the target
workspace; the package name does not determine the deployment URL.
The Workfront proxy shares the workspace but uses its own Runtime package,
`workfront`, configured under `application` in [app.config.yaml](./app.config.yaml).

## Configuration

Local values go in the git-ignored `.env` (`aio app use` generates the Runtime
part). In CI the same names come from GitHub. `CLIENTID`, `IMSORGID`, `SCOPES`,
`TECHNICALACCEMAIL`, `TECHNICALACCID` and the `CLIENTSECRET` secret are repository-level,
shared by all environments; the remaining values are set per `PROD` or `STAGE` environment
with its own Runtime namespace and credentials.

| Name | GitHub | Needed for |
| --- | --- | --- |
| `AIO_RUNTIME_AUTH`, `AIO_RUNTIME_NAMESPACE`, `AIO_RUNTIME_APIHOST` | secret, variables | Deploying |
| `CLIENTID`, `TECHNICALACCID`, `TECHNICALACCEMAIL`, `IMSORGID`, `SCOPES` | repository variables (all environments) | Deploying from CI |
| `CLIENTSECRET` | repository secret (all environments) | Deploying from CI |
| `PDF_SERVICES_CLIENT_ID` | repository variable (all environments) | PDF Accessibility Checker worker |
| `PDF_SERVICES_CLIENT_SECRET` | repository secret (all environments) | PDF Accessibility Checker worker |
| `AEM_ASSETS_HOST` | variable, optional | Pins the checker to one author origin |
| `AEM_PUBLISH_HOST` | variable, optional | Default host of `aem-cors-proxy` |
| `PROXY_ALLOWED_ORIGINS` | variable, optional | Extra CORS origins for `aem-cors-proxy` |
| `WORKFRONT_ORIGIN` | environment variable, required | Fixed Workfront tenant origin |
| `WORKFRONT_ALLOWED_ORIGINS` | environment variable, required | Allowed origins hosting the Workfront plugin |

## Develop and test

```shell
npm ci                  # root dependencies
npm test                # unit tests for the extensions and actions
npm run test:wknd       # react-app, next-js and pure-headless tests (run npm ci in each app first)
npm run lint
npm run build:wknd      # build the demo apps and the landing page
```

| Task | Command |
| --- | --- |
| Run everything locally | `aio app run` (served at `https://localhost:9080`; actions run on Runtime) |
| Run one extension | `aio app run --extension aem/cf-console-admin/1` or `aio app run --extension aem/assets/assetsview/1 --no-actions` |

Previewing an extension inside AEM needs extra query parameters; see each
extension's README.

## Deploy

| Task | Command |
| --- | --- |
| Deploy everything | `npm run deploy` |
| Deploy web assets only | `npm run deploy:wknd` (does not update actions) |
| Deploy one action | `aio app deploy --action aem/<name> --no-web-assets --no-publish --no-log-forwarding-update` |
| Deploy Workfront proxy only | `aio app deploy --action workfront/proxy --no-web-assets --no-publish --no-log-forwarding-update` |
| Undeploy | `aio app undeploy` |

**CI.** [deploy_prod.yml](./.github/workflows/deploy_prod.yml) runs on every push
to `main` (`PROD`) and `stage` (`STAGE`). **Run workflow** uses the selected branch;
deployment is restricted to these two branches. It validates the
settings above, installs the root and app dependencies (npm cache, in parallel)
with the `aio` CLI, runs the tests, then runs `npm run deploy` for the application
and both extensions with their actions, including `workfront/proxy`. Deployments are serialized per environment, use Runtime
credentials directly (no `.env`), and don't publish to Exchange or change log
forwarding.

There is no pull-request test workflow. Tests run in the deployment workflow on
pushes to `main` and `stage`.

The CDN is shared: each web deployment replaces its contents. `npm run deploy`
deploys actions without web assets, then deploys the combined application bundle
once via `npm run deploy:wknd`. Do not deploy individual extensions' web assets or
use bare `aio app deploy`: those uploads remove the other extension and demo apps.
CI checks that both extension pages and all demo app entry pages are available
after deployment.

The `stage` branch uses `AIO_RUNTIME_NAMESPACE` from the GitHub `STAGE`
environment; `main` uses the value from `PROD`. Do not infer either namespace
from the branch or package name. Register each environment's extension pages
separately in AEM using its deployed CDN origin. WKND menu links stay on the
deployed CDN, so staging opens staging apps and production opens production apps.

**Redeploying a published app.** A published app in the Production workspace can't
be deployed until an enterprise organization administrator revokes it in the Adobe
Exchange Manage panel. Republish it afterwards.

## Registering an extension in AEM

Deploying does not register anything. In AEM Extension Manager add a **Bring Your
Own extension** with a name, description, support email, the URL and the service
below, then enable it for the environment. If an extension page URL changes, edit
its registration too.

| Extension | URL | Service |
| --- | --- | --- |
| WKND Headless | `https://<AIO_RUNTIME_NAMESPACE>.adobeio-static.net/wkndheadless-extension.html` | AEM CF Console |
| PDF Accessibility Checker | `https://<AIO_RUNTIME_NAMESPACE>.adobeio-static.net/pdf-accessibility-extension.html` | AEM Assets View |
