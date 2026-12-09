const { readFileSync, writeFileSync } = require("node:fs");
const path = require("node:path");
const { runtimeNamespace } = require("./runtime-namespace.cjs");

const projectDirectory = path.resolve(__dirname, "..");
const source = path.join(projectDirectory, "react-app/src/sessionConfig.js");

// Unbundled copies have no build-time inlining, so the namespace is set on window.
function copySessionConfig(destination) {
  const namespace = runtimeNamespace();
  const prefix = namespace ? `window.WKND_RUNTIME_NAMESPACE = ${JSON.stringify(namespace)};\n` : "";
  writeFileSync(destination, prefix + readFileSync(source, "utf8"));
}

if (require.main === module) {
  copySessionConfig(path.join(projectDirectory, "pure-headless/public/session-config.js"));
}

module.exports = { copySessionConfig };
