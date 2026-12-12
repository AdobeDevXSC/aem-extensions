# Workfront Runtime Proxy

A backend-only App Builder component for the externally hosted Workfront
Experience Workspace plugin. It is not an AEM extension and has no web assets or
separate npm project.

The action was imported from
[aem-apps](https://github.com/AdobeDevXSC/aem-apps/tree/a2f59e13bd46c1c54088b8e3e8b2cca6ed7fa4ae/tools/apps/workfront/adobeio).
The plugin remains in that repository; this project owns deployment of the proxy.

## Configuration

No proxy-specific environment variables are required. The plugin sends its
DA-configured `workfront.origin` in the `X-Workfront-Origin` request header.
Only HTTPS subdomains of `workfront.com` on the default port are accepted;
credentials, paths, query strings, and fragments are rejected with `400`.
The routing header is not forwarded upstream.

The proxy allows any caller origin (`Access-Control-Allow-Origin: *`), including
requests without an `Origin` header. Clients send bearer tokens explicitly with
`credentials: 'omit'`; cookie-based credentialed CORS requests are not supported.
The AEM proxy's `PROXY_ALLOWED_ORIGINS` setting is unchanged.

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

Set `workfront.origin` to the tenant for API routing and record links. Stage and
production have separate Runtime namespaces and action URLs. Multiple sites can
use the same proxy with different tenants.

Deploy this proxy before publishing the updated plugin that sends
`X-Workfront-Origin`. Older clients without that header receive `400`; the proxy
no longer uses `WORKFRONT_ORIGIN` or `WORKFRONT_ALLOWED_ORIGINS`.

## Behavior and Runtime settings

- Forwards only normalized `/attask/api/vX.Y/...` paths to the validated request tenant.
- Allows `GET`, `POST`, `PUT`, and CORS preflight `OPTIONS`.
- Allows any caller origin; requires a bearer token for API calls.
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

After deployment, check preflight and missing-token behavior using any origin:

```sh
PROXY=https://<AIO_RUNTIME_NAMESPACE>.adobeioruntime.net/api/v1/web/workfront/proxy
ORIGIN=https://main--aem-apps--adobe-rnd.aem.live

# Expect 204 with Access-Control-Allow-Origin: *.
curl -i -X OPTIONS "$PROXY/attask/api/v21.0/user/current" \
  -H "Origin: $ORIGIN" \
  -H 'Access-Control-Request-Method: GET' \
  -H 'Access-Control-Request-Headers: authorization,x-workfront-origin'

# Expect 401 with "A bearer token is required."
curl -i "$PROXY/attask/api/v21.0/user/current" \
  -H "Origin: $ORIGIN" \
  -H 'X-Workfront-Origin: https://your-tenant.my.workfront.com'
```
