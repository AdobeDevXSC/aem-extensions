const { ActionError } = require('./aem');

const FAILED = ['Failed', 'Failed manually'];
const PASSED = ['Passed', 'Passed manually'];

function tally(value, counts) {
  if (Array.isArray(value)) value.forEach(child => tally(child, counts));
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (key === 'Status' && typeof child === 'string') counts[child] = (counts[child] || 0) + 1;
      else tally(child, counts);
    }
  }
}

// Never reports a pass for a report whose rules cannot be recognized.
function summarize(report) {
  const counts = {};
  tally(report, counts);
  const sum = names => names.reduce((total, name) => total + (counts[name] || 0), 0);
  const failed = sum(FAILED);
  const needsManualCheck = counts['Needs manual check'] || 0;
  const passed = sum(PASSED);
  if (failed + needsManualCheck + passed === 0) {
    throw new ActionError(502, 'The accessibility report did not include recognizable rule results.');
  }
  let status = 'passed';
  if (failed) status = 'failed';
  else if (needsManualCheck) status = 'needs-manual-check';
  return { status, failed, needsManualCheck, passed };
}

module.exports = { summarize };
