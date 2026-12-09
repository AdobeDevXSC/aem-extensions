const { spawnSync } = require("node:child_process");
const { copyFileSync, cpSync, rmSync } = require("node:fs");
const path = require("node:path");
const { copySessionConfig } = require("./copy-session-config.cjs");
const { runtimeNamespace } = require("./runtime-namespace.cjs");

const projectDirectory = path.resolve(__dirname, "../../../..");
const appsDirectory = path.resolve(__dirname, "..");
const appDirectory = path.join(appsDirectory, "react-app");
const outputDirectory = path.join(projectDirectory, "dist/application/web-prod");
const namespace = runtimeNamespace();
// aio loads .env itself, but the app bundlers and child builds need the namespace passed explicitly.
const namespaceEnv = {
  AIO_RUNTIME_NAMESPACE: namespace,
  REACT_APP_AIO_RUNTIME_NAMESPACE: namespace,
  NEXT_PUBLIC_AIO_RUNTIME_NAMESPACE: namespace,
};
const reactBuildScript = require.resolve("react-scripts/scripts/build", { paths: [appDirectory] });
const result = spawnSync(process.execPath, [reactBuildScript], {
  cwd: appDirectory,
  stdio: "inherit",
  env: {
    ...process.env,
    ...namespaceEnv,
    PUBLIC_URL: "/react-app",
    BUILD_PATH: path.join(outputDirectory, "react-app"),
    GENERATE_SOURCEMAP: "false",
  },
});

if (result.error) throw result.error;
if (result.status !== 0) {
  throw new Error(`React build failed (${result.signal || result.status}).`);
}

const nextDirectory = path.join(appsDirectory, "next-js");
const nextBuild = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "export"], {
  cwd: nextDirectory,
  stdio: "inherit",
  env: { ...process.env, ...namespaceEnv, NEXT_PUBLIC_BASE_PATH: "/next-js", NEXT_TELEMETRY_DISABLED: "1" },
});
if (nextBuild.error) throw nextBuild.error;
if (nextBuild.status !== 0) {
  throw new Error(`Next.js export failed (${nextBuild.signal || nextBuild.status}).`);
}

const nextOutput = path.join(outputDirectory, "next-js");
rmSync(nextOutput, { recursive: true, force: true });
cpSync(path.join(nextDirectory, "out"), nextOutput, { recursive: true });

const pureDirectory = path.join(appsDirectory, "pure-headless");
copySessionConfig(path.join(appsDirectory, "pure-headless/public/session-config.js"));
const pureBuildScript = require.resolve("react-scripts/scripts/build", { paths: [pureDirectory] });
const pureBuild = spawnSync(process.execPath, [pureBuildScript], {
  cwd: pureDirectory,
  stdio: "inherit",
  env: {
    ...process.env,
    ...namespaceEnv,
    PUBLIC_URL: "/pure-headless",
    BUILD_PATH: path.join(outputDirectory, "pure-headless"),
    GENERATE_SOURCEMAP: "false",
  },
});
if (pureBuild.error) throw pureBuild.error;
if (pureBuild.status !== 0) {
  throw new Error(`Pure headless build failed (${pureBuild.signal || pureBuild.status}).`);
}

const extensionBuild = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "build:extension"], {
  cwd: projectDirectory,
  stdio: "inherit",
  env: { ...process.env, ...namespaceEnv },
});
if (extensionBuild.error) throw extensionBuild.error;
if (extensionBuild.status !== 0) {
  throw new Error(`Extension build failed (${extensionBuild.signal || extensionBuild.status}).`);
}
cpSync(path.join(projectDirectory, "dist/aem-cf-console-admin-1/web-prod"), outputDirectory, { recursive: true });
const assetsExtensionBuild = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "build:assets-extension"], {
  cwd: projectDirectory,
  stdio: "inherit",
  env: { ...process.env, ...namespaceEnv },
});
if (assetsExtensionBuild.error) throw assetsExtensionBuild.error;
if (assetsExtensionBuild.status !== 0) {
  throw new Error(`Assets extension build failed (${assetsExtensionBuild.signal || assetsExtensionBuild.status}).`);
}
cpSync(path.join(projectDirectory, "dist/aem-assets-assetsview-1/web-prod"), outputDirectory, { recursive: true });
copyFileSync(path.join(appsDirectory, "landing/index.html"), path.join(outputDirectory, "index.html"));
copySessionConfig(path.join(outputDirectory, "session-config.js"));
