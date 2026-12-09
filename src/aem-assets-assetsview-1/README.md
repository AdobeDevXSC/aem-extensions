# PDF Accessibility Checker extension

Extension point `aem/assets/assetsview/1` (service: **AEM Assets View**, which needs
Assets Ultimate). It adds **Check PDF accessibility** to the selection action bar for
one or more `.pdf` assets in Assets, Collections, Recent or Search, and a **PDF
accessibility** panel to the Details View. It isn't offered for folders, other file
types, mixed selections or Trash. Checks are manual; nothing runs on upload.

## What it uses

| Piece | Where | Role |
| --- | --- | --- |
| Extension page | `web-src/` | Registers the action and panel, renders the dialog and report |
| `check-pdf-accessibility` | `actions/check-pdf-accessibility/` | Web action (no gateway auth; AEM validates the user's token): validates the request, creates the issues tag, records `checking`, starts the worker (`run`), returns saved status (`status`), clears saved data (`clear`) |
| `check-pdf-accessibility-worker` | `actions/check-pdf-accessibility-worker/` | Not a web action; 10-minute timeout, 512 MB. Runs the whole workflow in the background |
| Adobe PDF Services | external | **Accessibility Checker** and **Auto-Tag** jobs |
| AEM Author | external | Assets HTTP API (metadata), direct binary upload (new versions), tag commands |

The extension sends only the author host, asset path and the user's token to the
action. The action has no `require-adobe-auth` annotation, so users from any Adobe
org can call it; the first AEM call with their token is what authorizes the request, and
the worker only starts after it succeeds. The web action needs the `provide-api-key`
annotation to start the worker.
The worker receives the token as an invocation parameter, so it appears in that
activation's record: restrict who can read activations in the workspace.

## Workflow

It runs entirely server side, so closing the UI doesn't stop it.

1. Read the original PDF from AEM (must be `application/pdf` with a PDF header, at most 100 MiB).
2. Run the Accessibility Checker on it.
3. **No failures:** record `passed` or `needs-manual-check`. The PDF is left alone.
4. **Any failure:** auto-tag it once, then in parallel (a) save the tagged PDF to AEM as a **new version** and (b) re-check Acrobat's tagged output directly, without downloading it from AEM or uploading it again.
5. Wait for both, then record the final report and status. A failure in either records an error.

The version is labeled `PDF accessibility auto-tag (Adobe PDF Services) <UTC timestamp>`
with a comment naming the tool. Auto-tagging adds structure but not alternative text,
language or title, so the re-check can still fail.

## Results on the asset

Stored in `jcr:content/metadata` (unprefixed, because a custom namespace would need
registering in AEM):

| Property | Meaning |
| --- | --- |
| `pdfAccessibilityStatus` | `checking` (includes auto-tagging, saving and re-checking), `passed`, `failed`, `needs-manual-check`, `error`; legacy `auto-tagging` and `auto-tagged` still read |
| `pdfAccessibilityFailed`, `…NeedsManualCheck`, `…Passed` | Rule counts from the latest check |
| `pdfAccessibilityStartedAt`, `…CheckedAt`, `…AutoTaggedAt` | ISO timestamps |
| `pdfAccessibilityError` | Why the last run failed |
| `pdfAccessibilityReport` | Adobe's report as JSON (up to 512 KB) |

The tag `workflow:dam/accessibility-check/accessibility-issues-found` ("Accessibility
Issues Found") is set when the final report has at least one failed rule. It is
cleared when a new check starts, when there are no failures (including manual-check
only results), or on error. The web action creates the tag and its parents if missing,
which needs permission to create tags under `/content/cq:tags/workflow`. A run that
stops reporting for 15 minutes shows as an error.

## Panel behavior

Status is polled every 15 seconds, with a button to refresh immediately. The panel shows
the Failed / Manual check / Passed counts, the report (downloadable as JSON) and the
Last checked / Auto-tagged timestamps. With several PDFs selected each has its own
status and report, and **Check all** starts them one request at a time, skipping any
already running.

**Debug reset.** Open **About this check** and use **Clear check** to delete every
`pdfAccessibility*` property and the status tag references, verified by reading them
back. It leaves the PDF and its versions alone and is blocked while a check runs. It
isn't an authorization boundary: the `clear` operation needs the same login and AEM
write access as a check.

## Configuration

| Name | Where | Needed |
| --- | --- | --- |
| `PDF_SERVICES_CLIENT_ID`, `PDF_SERVICES_CLIENT_SECRET` | `.env`; GitHub repository variable and secret | Yes, worker only |
| `AEM_ASSETS_HOST` | `.env`; GitHub variable | Optional: pins the checker to one author origin |

These are server-side Runtime inputs set in `ext.config.yaml`, not browser settings.
Get credentials from [PDF Services API](https://developer.adobe.com/document-services/docs/overview/pdf-services-api/).
Without credentials the check records a configuration error on the asset.

The Assets UI sends the author origin it runs in, and the actions accept only
`https://author-*.adobeaemcloud.com`. If `AEM_ASSETS_HOST` is set, the request must
match it exactly. Because the PDF Services credentials are yours, anyone with an Adobe
login can otherwise use your quota from their own AEM; set `AEM_ASSETS_HOST` to
restrict it.

All AEM reads and writes use the signed-in user's token, so the user needs write access
to the asset. No AEM service credentials are used and no token or secret goes in a URL.

## Register and preview

Register with `https://<AIO_RUNTIME_NAMESPACE>.adobeio-static.net/pdf-accessibility-extension.html`
and the **AEM Assets View** service only. The panel is part of Assets View. Assets View
extensibility must be enabled for your tenant by Adobe Customer Support.
Replace `<AIO_RUNTIME_NAMESPACE>` with the target workspace's configured namespace
(`STAGE` or `PROD` in CI), and register each environment's URL separately.

To preview locally, deploy the actions first (the static dev server can't run the POST
endpoint, so localhost previews call the actions on the hosted CDN), then serve the page:

```shell
aio app deploy --action aem/check-pdf-accessibility --action aem/check-pdf-accessibility-worker --no-web-assets --no-publish --no-log-forwarding-update
aio app run --extension aem/assets/assetsview/1 --no-actions
```

Local previews call the actions at `https://<AIO_RUNTIME_NAMESPACE>.adobeio-static.net`,
using the namespace in `.env` (or the CI environment) when the page is built, so change
`.env` to preview against a different workspace.

Trust the local certificate and open Assets View with `devMode=true` and
`ext.aem%2Fassets%2Fassetsview%2F1=https%3A%2F%2Flocalhost%3A9080%2Fpdf-accessibility-extension.html`
in the query string before `#`. Disable the registered extension while testing so it
isn't loaded twice. The page alone has no AEM session. See
[Adobe's local testing docs](https://developer.adobe.com/uix/docs/services/aem-assets-view/debug/).

## Limits and caveats

Files over 100 MiB are rejected, and a PDF that can't finish within the 10-minute
worker limit shows as an error. PDF Services quota and its data-retention policy apply
to both jobs. **A completed check is not an accessibility pass or compliance
certification.** Automated checks cover only machine-verifiable PDF/UA and WCAG
requirements; review reading order, alternative text and every manual-check item
yourself. See [Adobe's checker docs](https://developer.adobe.com/document-services/docs/overview/pdf-services-api/howtos/pdf-accessibility-checker-api).

## Tests and manual checks

`npm test` (root) runs `test/pdf-accessibility-action.test.js`,
`test/pdf-accessibility-worker.test.js`, `test/assets-pdf-extension.test.js` and
`test/assets-pdf-checker-ui.test.js`. To verify by hand: run a check as an authorized
user and confirm the report and download; select several PDFs and confirm separate
status and report; select a JPEG, a folder or a mixed set and confirm the action is
absent; a renamed non-PDF must be rejected; a password-protected PDF must show an
error, not a pass.
