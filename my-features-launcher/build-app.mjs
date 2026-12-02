// MY-FEATURES: builds "T3 Code (Mine).app" (feature 13) next to the code. Rerun it after moving
// the repo or changing Node/vp installs: it bakes in today's paths, because apps opened from
// Finder or the Dock don't load your shell's PATH.
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

const repo = NodePath.resolve(import.meta.dirname, "..");
const APP_NAME = "T3 Code (Mine)";
const appPath = NodePath.join(repo, `${APP_NAME}.app`);

const searchDirs = [
  ...(process.env.PATH ?? "").split(":"),
  NodePath.join(NodeOS.homedir(), ".local/share/vite-plus/bin"),
  "/opt/homebrew/bin",
  "/usr/local/bin",
].filter((dir) => dir.length > 0);

function findTool(name) {
  for (const dir of searchDirs) {
    const candidate = NodePath.join(dir, name);
    try {
      NodeFS.accessSync(candidate, NodeFS.constants.X_OK);
      if (NodeFS.statSync(candidate).isFile()) return candidate;
    } catch {
      // Not in this folder.
    }
  }
  throw new Error(`Couldn't find "${name}". Install it, or add its folder to PATH, then rerun.`);
}

const node = findTool("node");
const vp = findTool("vp");
const cargoBin = NodePath.join(NodeOS.homedir(), ".cargo/bin");
const pathDirs = [
  ...new Set([
    NodePath.dirname(vp),
    NodePath.dirname(node),
    "/opt/homebrew/bin",
    "/usr/local/bin",
    ...(NodeFS.existsSync(cargoBin) ? [cargoBin] : []),
    "/usr/bin",
    "/bin",
    "/usr/sbin",
    "/sbin",
  ]),
];

const shellQuote = (text) => `'${text.replaceAll("'", "'\\''")}'`;
const script = `#!/bin/bash
# Made by my-features-launcher/build-app.mjs. Rerun that instead of editing this file.
export PATH=${shellQuote(pathDirs.join(":"))}
cd ${shellQuote(repo)} || exit 1
mkdir -p .t3
exec ${shellQuote(node)} my-features-launcher/launcher.mjs >> .t3/launcher.log 2>&1
`;

const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key><string>launch</string>
  <key>CFBundleIdentifier</key><string>local.my-features.t3code-launcher</string>
  <key>CFBundleName</key><string>${APP_NAME}</string>
  <key>CFBundleDisplayName</key><string>${APP_NAME}</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleIconFile</key><string>icon</string>
  <key>LSUIElement</key><true/>
</dict>
</plist>
`;

NodeFS.rmSync(appPath, { recursive: true, force: true });
NodeFS.mkdirSync(NodePath.join(appPath, "Contents/MacOS"), { recursive: true });
NodeFS.mkdirSync(NodePath.join(appPath, "Contents/Resources"), { recursive: true });
NodeFS.writeFileSync(NodePath.join(appPath, "Contents/Info.plist"), plist);
NodeFS.writeFileSync(NodePath.join(appPath, "Contents/MacOS/launch"), script, { mode: 0o755 });

const iconCandidates = [
  NodePath.join(
    repo,
    "apps/desktop/.electron-runtime/T3 Code (Dev).app/Contents/Resources/icon.icns",
  ),
  NodePath.join(repo, "apps/desktop/resources/icon.icns"),
];
const icon = iconCandidates.find((candidate) => NodeFS.existsSync(candidate));
if (icon) NodeFS.copyFileSync(icon, NodePath.join(appPath, "Contents/Resources/icon.icns"));

const excludeFile = NodePath.resolve(
  repo,
  NodeChildProcess.execFileSync("git", ["rev-parse", "--git-path", "info/exclude"], {
    cwd: repo,
    encoding: "utf8",
  }).trim(),
);
const excludeLine = `/${APP_NAME}.app/`;
const excluded = NodeFS.existsSync(excludeFile) ? NodeFS.readFileSync(excludeFile, "utf8") : "";
if (!excluded.split("\n").includes(excludeLine)) {
  NodeFS.mkdirSync(NodePath.dirname(excludeFile), { recursive: true });
  NodeFS.appendFileSync(
    excludeFile,
    `${excluded.endsWith("\n") || excluded === "" ? "" : "\n"}${excludeLine}\n`,
  );
}

console.log(`Built ${appPath}`);
console.log(`  node: ${node}`);
console.log(`  vp:   ${vp}`);
console.log(`  icon: ${icon ?? "none found (uses the default app icon)"}`);
