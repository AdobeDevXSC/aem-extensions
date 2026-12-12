# Workfront Runtime Proxy

A backend-only App Builder component for the externally hosted Workfront
Experience Workspace plugin. It is not an AEM extension and has no web assets or
separate npm project.

The action was imported from
[aem-apps](https://github.com/AdobeDevXSC/aem-apps/tree/a2f59e13bd46c1c54088b8e3e8b2cca6ed7fa4ae/tools/apps/workfront/adobeio).
The plugin remains in that repository; this project owns deployment of the proxy.

## Configuration

Set these in the root git-ignored `.env` for local deployment, or as GitHub
environment variables for both `STAGE` and `PROD`:

| Variable | Meaning |
| --- | --- |
| `WORKFRONT_ORIGIN` | Fixed Workfront tenant origin, e.g. `https://your-tenant.my.workfront.com`. Must match the plugin's `workfront.origin`. |
| `WORKFRONT_ALLOWED_ORIGINS` | Comma-separated origins hosting the plugin, e.g. `https://main--aem-apps--adobe-rnd.aem.live`. Exact matches or `*` for one hostname label are supported. |

The root manifest maps `WORKFRONT_ALLOWED_ORIGINS` to the action's
`ALLOWED_ORIGINS` input. It is independent of the AEM proxy's
`PROXY_ALLOWED_ORIGINS`.

No Workfront API key or secret is deployed. The plugin supplies the author's
Experience Workspace IMS bearer token; Workfront validates it and applies the
author's permissions. The tenant must accept that token.

## Deploy and connect

From the repository root, use `npm run deploy` to deploy everything, or deploy
only this action:

```sh
aio app deploy --action workfront/proxy --no-web-assets --no-publish --no-log-forwarding-update
```

Do not use bare `aio app deploy`; this project requires a combined web deployment
to preserve the other extensions and demo apps.

In the plugin's DA configuration **data** sheet, set `workfront.origin.proxy` to:

```text
https://<AIO_RUNTIME_NAMESPACE>.adobeioruntime.net/api/v1/web/workfront/proxy
```

Keep `workfront.origin` set to the tenant for record links. Stage and production
have separate Runtime namespaces, action URLs, and configuration.

## Behavior and Runtime settings

- Forwards only normalized `/attask/api/vX.Y/...` paths to the configured tenant.
- Allows `GET`, `POST`, `PUT`, and CORS preflight `OPTIONS`.
- Requires an allowed browser origin and a bearer token for API calls.
- Forwards only `Authorization`, `Content-Type`, and `Accept`; accepts form or
  JSON request bodies. Upstream redirects are rejected.
- `raw-http: true` preserves the raw path, query, and body.
- `web-custom-options: true` lets the action handle preflights itself.
- `final: true` prevents request parameters from overriding configured inputs.
- `require-adobe-auth: false` is intentional: the plugin token is issued to a
  different client, and Workfront performs authentication.

The action URL is public; CORS is not authentication. Runtime web-action limits
apply, including 1 MB request/response payloads and a 60-second timeout.

## Verify

Run unit tests from the repository root:

```sh
npm test -- --runInBand test/workfront-proxy.test.js
```

After deployment, check preflight and missing-token behavior using a configured
allowed origin:

```sh
PROXY=https://<AIO_RUNTIME_NAMESPACE>.adobeioruntime.net/api/v1/web/workfront/proxy
ORIGIN=https://main--aem-apps--adobe-rnd.aem.live

# Expect 204 with Access-Control-Allow-Origin matching ORIGIN.
curl -i -X OPTIONS "$PROXY/attask/api/v21.0/user/current" \
  -H "Origin: $ORIGIN" \
  -H 'Access-Control-Request-Method: GET' \
  -H 'Access-Control-Request-Headers: authorization'

# Expect 401 with "A bearer token is required."
curl -i "$PROXY/attask/api/v21.0/user/current" -H "Origin: $ORIGIN"
```
