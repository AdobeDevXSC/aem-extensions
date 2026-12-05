const { copyFileSync } = require("node:fs");
const path = require("node:path");

const projectDirectory = path.resolve(__dirname, "..");
copyFileSync(
  path.join(projectDirectory, "react-app/src/sessionConfig.js"),
  path.join(projectDirectory, "pure-headless/public/session-config.js"),
);
