const { Core } = require('@adobe/aio-sdk');
const { Readable } = require('node:stream');
const {
  PDFServices, ServicePrincipalCredentials, ClientConfig, MimeType,
  PDFAccessibilityCheckerJob, PDFAccessibilityCheckerResult, AutotagPDFJob, AutotagPDFResult,
} = require('@adobe/pdfservices-node-sdk');
const {
  ActionError, FIELDS, MAX_PDF_BYTES, authorHost, pdfPath, readOriginalPdf, uploadNewVersion,
} = require('../check-pdf-accessibility/aem');
const { setState } = require('../check-pdf-accessibility/taxonomy');
const { summarize } = require('../check-pdf-accessibility/report');

const MAX_REPORT_BYTES = 512 * 1024;

async function readLimited(stream, limit, message) {
  const chunks = [];
  let length = 0;
  for await (const chunk of stream) {
    length += Buffer.byteLength(chunk);
    if (length > limit) {
      stream.destroy();
      throw new ActionError(502, message);
    }
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function uploadPdf(pdfServices, bytes) {
  const readStream = Readable.from(bytes);
  try {
    return await pdfServices.upload({ readStream, mimeType: MimeType.PDF });
  } finally {
    readStream.destroy();
  }
}

// Reuses PDF Services assets between jobs; the SDK polls until each job finishes.
async function runJob(pdfServices, inputAsset, Job, Result) {
  const pollingURL = await pdfServices.submit({ job: new Job({ inputAsset }) });
  return (await pdfServices.getJobResult({ pollingURL, resultType: Result })).result;
}

async function check(pdfServices, inputAsset) {
  const result = await runJob(pdfServices, inputAsset, PDFAccessibilityCheckerJob, PDFAccessibilityCheckerResult);
  const content = await pdfServices.getContent({ asset: result.report });
  const raw = await readLimited(content.readStream, MAX_REPORT_BYTES, 'The accessibility report exceeds the supported size.');
  const report = JSON.parse(raw.toString('utf8'));
  if (!report || typeof report !== 'object' || Object.keys(report).length === 0) {
    throw new ActionError(502, 'Adobe returned an empty or invalid accessibility report.');
  }
  return { report, summary: summarize(report) };
}

async function autotag(pdfServices, inputAsset) {
  const result = await runJob(pdfServices, inputAsset, AutotagPDFJob, AutotagPDFResult);
  if (!result.taggedPDF) throw new ActionError(502, 'Adobe did not return a tagged PDF.');
  const content = await pdfServices.getContent({ asset: result.taggedPDF });
  const tagged = await readLimited(content.readStream, MAX_PDF_BYTES, 'The tagged PDF exceeds the supported size.');
  if (!tagged.subarray(0, 1024).includes(Buffer.from('%PDF-'))) {
    throw new ActionError(502, 'Adobe returned a tagged file that is not a PDF.');
  }
  return { asset: result.taggedPDF, bytes: tagged };
}

function checkFields({ report, summary }) {
  return {
    [FIELDS.failed]: summary.failed,
    [FIELDS.needsManualCheck]: summary.needsManualCheck,
    [FIELDS.passed]: summary.passed,
    [FIELDS.checkedAt]: new Date().toISOString(),
    [FIELDS.report]: JSON.stringify(report),
    [FIELDS.error]: '',
  };
}

function failureMessage(error) {
  if (error instanceof ActionError) return error.message;
  if (error.type === 'max-size') return 'PDF files must be no larger than 100 MiB.';
  return 'The PDF accessibility service could not complete the request. Verify the service credentials, quota, and AEM access, then run the check again.';
}

// Runs the whole workflow in the background, recording each stage on the asset so the extension can follow it.
async function main(params) {
  const logger = Core.Logger('check-pdf-accessibility-worker', { level: params.LOG_LEVEL || 'info' });
  const { assetPath, token } = params;
  let host;
  try {
    host = authorHost(params);
    if (typeof token !== 'string' || !token.trim() || !pdfPath(assetPath)) {
      throw new ActionError(400, 'A bearer token and a valid .pdf asset path are required.');
    }
    if (!params.PDF_SERVICES_CLIENT_ID || !params.PDF_SERVICES_CLIENT_SECRET) {
      throw new ActionError(503, 'Configure PDF Services credentials on the Runtime action.');
    }
    const pdfServices = new PDFServices({
      credentials: new ServicePrincipalCredentials({
        clientId: params.PDF_SERVICES_CLIENT_ID,
        clientSecret: params.PDF_SERVICES_CLIENT_SECRET,
      }),
      clientConfig: new ClientConfig({ timeout: 15000 }),
    });

    const original = await readOriginalPdf(host, assetPath, token);
    const inputAsset = await uploadPdf(pdfServices, original);
    const checked = await check(pdfServices, inputAsset);
    const { summary } = checked;
    const results = checkFields(checked);
    if (summary.status !== 'failed') {
      await setState(host, assetPath, token, { ...results, [FIELDS.status]: summary.status }, null);
      return { status: summary.status };
    }

    // No intermediate status write: the asset stays 'checking' until the final write, since AEM may version each write.
    const tagged = await autotag(pdfServices, inputAsset);
    // Both branches must settle before recording completion or failure.
    const [saved, rechecked] = await Promise.allSettled([
      uploadNewVersion({ host, assetPath, token, bytes: tagged.bytes }),
      check(pdfServices, tagged.asset),
    ]);
    if (saved.status === 'rejected') throw saved.reason;
    if (rechecked.status === 'rejected') throw rechecked.reason;
    const finalStatus = rechecked.value.summary.status;
    await setState(host, assetPath, token, {
      ...checkFields(rechecked.value),
      [FIELDS.status]: finalStatus, [FIELDS.autoTaggedAt]: new Date().toISOString(),
    }, finalStatus === 'failed' ? 'issues' : null);
    return { status: finalStatus };
  } catch (error) {
    // SDK errors can contain credentials or signed URLs; log only their classification, never payloads.
    const code = [error.name, error.code, error.statusCode || error.status, error.errorCode]
      .filter((part) => typeof part === 'string' || typeof part === 'number').join(' ');
    logger.error(`PDF accessibility check failed${code ? ` (${code})` : ''}.`);
    const message = failureMessage(error);
    try {
      if (host && pdfPath(assetPath) && token) {
        await setState(host, assetPath, token, { [FIELDS.status]: 'error', [FIELDS.error]: message }, null);
      }
    } catch (recordError) {
      logger.error('Unable to record the failure on the asset.');
    }
    return { error: { statusCode: error instanceof ActionError ? error.status : 502, body: { error: message } } };
  }
}

module.exports = { main };
