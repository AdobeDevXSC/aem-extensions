/* eslint-env browser */
const { registerExtension } = require('./extension');
const { openChecker, openPanel } = require('./checker');

const hash = window.location.hash;
const embedded = hash === '#checker' || hash === '#panel';
const initialize = { '#checker': openChecker, '#panel': openPanel }[hash] || registerExtension;
initialize().then(() => {
  if (!embedded) {
    document.getElementById('status').textContent = 'PDF accessibility extension connected.';
  }
}).catch((error) => {
  console.error('PDF accessibility extension initialization failed.');
  const status = document.getElementById('status');
  status.setAttribute('role', 'alert');
  status.textContent = `Unable to connect the PDF checker. Open it from AEM Assets View. ${error.message}`;
});
