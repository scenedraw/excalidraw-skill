#!/usr/bin/env node
// Opens an .excalidraw file in Scenedraw, where the person can edit it and
// save it to their own Google Drive. The drawing travels inside the link,
// after the #, which browsers never send to a server.
//   node open.mjs diagram.excalidraw [--name "Login flow"] [--print]
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { deflateRawSync } from "node:zlib";

const SITE = process.env.SCENEDRAW_URL ?? "https://scenedraw.app";
/** Longer links are unreliable in some browsers. */
const MAX_LINK = 200_000;

const args = process.argv.slice(2);
const print = args.includes("--print");
const nameFlag = args.indexOf("--name");
const givenName = nameFlag >= 0 ? args[nameFlag + 1] : null;
if (nameFlag >= 0 && (!givenName || givenName.startsWith("--"))) {
  console.error('--name needs a name after it, like --name "Login flow".');
  process.exit(1);
}
const file = args.find(
  (arg, i) => !arg.startsWith("--") && (nameFlag < 0 || i !== nameFlag + 1),
);

const byHand = (reason) => {
  console.error(
    `${reason}\nAsk the person to open ${SITE} and drag this file onto the canvas:\n${resolve(file ?? "")}`,
  );
  process.exit(1);
};

if (!file) {
  console.error(
    'Usage: node open.mjs diagram.excalidraw [--name "Login flow"] [--print]',
  );
  process.exit(1);
}
let scene;
try {
  scene = JSON.parse(readFileSync(file, "utf8"));
} catch (error) {
  console.error(`Can't read ${file}: ${error.message}`);
  process.exit(1);
}
if (scene?.type !== "excalidraw") {
  console.error(
    `${file} isn't an .excalidraw file ("type" must be "excalidraw").`,
  );
  process.exit(1);
}

const name = givenName ?? basename(file).replace(/\.excalidraw$/, "");
const packed = deflateRawSync(JSON.stringify(scene), { level: 9 }).toString(
  "base64url",
);
const link = `${SITE}/open#${new URLSearchParams({ name, scene: packed })}`;
if (link.length > MAX_LINK) {
  byHand(
    "This drawing is too big for a link, usually because it has pictures in it.",
  );
}
if (print) {
  console.log(link);
  process.exit(0);
}

// Open a small local page that goes to the link: some systems cut off long
// links given to them directly.
const folder = mkdtempSync(join(tmpdir(), "scenedraw-"));
const page = join(folder, "open.html");
/** The page holds the drawing, so don't leave it behind. */
const tidy = () => rmSync(folder, { recursive: true, force: true });
writeFileSync(
  page,
  `<!doctype html><meta charset="utf-8"><title>Opening in Scenedraw</title><script>location.replace(${JSON.stringify(link)})</script>`,
);
const url = pathToFileURL(page).href;
const [command, commandArgs] =
  process.platform === "darwin"
    ? ["open", [url]]
    : process.platform === "win32"
      ? ["cmd", ["/c", "start", "", url]]
      : ["xdg-open", [url]];
const child = spawn(command, commandArgs, { stdio: "ignore", detached: true });
child.on("error", () => {
  tidy();
  byHand("Couldn't open a browser here.");
});
child.on("exit", (code) => {
  if (code) {
    tidy();
    byHand("Couldn't open a browser here.");
  }
  console.log(`Opened "${name}" in Scenedraw.`);
  // Give the browser time to read the page first.
  setTimeout(tidy, 5000);
});
