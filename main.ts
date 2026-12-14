// Entry for boost-x-daily-20261214-2000.
// The real entry is the four quote posts on X; this program only
// checks POSTS.json and hands an untouched copy to the output folder.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

function fail(message: string): never {
  console.error(`POSTS.json check failed: ${message}`);
  process.exit(1);
}

const sourcePath = join(botDir, "POSTS.json");
let raw: Buffer;
try {
  raw = readFileSync(sourcePath);
} catch {
  fail(`cannot read ${sourcePath}`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw.toString("utf8"));
} catch {
  fail("file is not valid JSON");
}

if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
  fail('top level must be an object like {"posts": [...]}');
}
const posts = (parsed as { posts?: unknown }).posts;
if (!Array.isArray(posts)) {
  fail('"posts" must be an array of post URLs');
}
if (posts.length < 1 || posts.length > 4) {
  fail(`expected 1 to 4 posts, found ${posts.length}`);
}

// One handle for the whole list, each status id named at most once.
const statusPattern =
  /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)(?:[?#].*)?$/;
let handle: string | null = null;
const seenIds = new Set<string>();
for (const item of posts) {
  if (typeof item !== "string") {
    fail("every entry in \"posts\" must be a string URL");
  }
  const match = statusPattern.exec(item);
  if (match === null) {
    fail(`not an X status URL: ${item}`);
  }
  const [, itemHandle, statusId] = match;
  if (statusId.startsWith("0")) {
    fail(
      `status ${statusId} looks like a placeholder, not a real post: ` +
        "real X status ids never start with 0",
    );
  }
  if (handle === null) {
    handle = itemHandle.toLowerCase();
  } else if (itemHandle.toLowerCase() !== handle) {
    fail(`posts must share one handle; saw @${handle} and @${itemHandle}`);
  }
  if (seenIds.has(statusId)) {
    fail(`status ${statusId} is listed twice`);
  }
  seenIds.add(statusId);
}

// Copy the file exactly as it stands, then read the copy back and
// compare bytes so a short or altered write cannot slip through.
mkdirSync(outputDir, { recursive: true });
const targetPath = join(outputDir, "POSTS.json");
writeFileSync(targetPath, raw);
const copied = readFileSync(targetPath);
if (!copied.equals(raw)) {
  fail("the copy in the output folder differs from POSTS.json");
}

console.log(
  `ok: ${posts.length} post(s) from @${handle} copied to ${targetPath}`,
);
