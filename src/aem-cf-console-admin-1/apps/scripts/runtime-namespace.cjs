const { existsSync, readFileSync } = require("node:fs");
const path = require("node:path");

const envFile = path.resolve(__dirname, "../../../../.env");

function fromEnvFile() {
  if (!existsSync(envFile)) return "";
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const match = /^\s*AIO_runtime_namespace\s*=\s*(.*?)\s*$/i.exec(line);
    if (match) return match[1].replace(/^(["'])(.*)\1$/, "$2");
  }
  return "";
}

// The CI environment wins over the local .env, matching how the aio CLI resolves it.
function runtimeNamespace() {
  return process.env.AIO_RUNTIME_NAMESPACE || process.env.AIO_runtime_namespace || fromEnvFile();
}

module.exports = { runtimeNamespace };
