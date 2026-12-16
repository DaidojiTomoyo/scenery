#!/usr/bin/env node
/**
 * Sync local binary scene assets (`.glb`, `.bin`, `.webp`) from `public/` to Cloudflare R2
 * using the project's installed `cf` CLI.
 *
 * Usage:
 *   pnpm run r2:sync -- --bucket scenery-assets --dry-run
 *   pnpm run r2:sync -- --bucket scenery-assets
 *   pnpm run r2:sync -- --bucket scenery-assets --prefix summer-palace
 */
import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { extname, join, posix, relative, resolve } from "node:path";

const MIME_BY_EXT = {
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ktx2": "image/ktx2",
};

const SKIP_DIRS = new Set(["covers"]);

const DEFAULT_BUCKET = "scenery-assets";

function parseArgs(argv) {
  const opts = {
    bucket: process.env.R2_BUCKET ?? DEFAULT_BUCKET,
    prefix: "",
    dryRun: false,
    local: false,
    includeCovers: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--bucket" || arg === "-b") opts.bucket = argv[++i] ?? "";
    else if (arg === "--prefix" || arg === "-p") opts.prefix = (argv[++i] ?? "").replace(/^\/+|\/+$/g, "");
    else if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--local") opts.local = true;
    else if (arg === "--include-covers") opts.includeCovers = true;
    else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: pnpm run r2:sync -- --bucket <bucket-name> [--prefix <subdir>] [--dry-run] [--include-covers]",
      );
      process.exit(0);
    }
  }
  return opts;
}

function collectFiles(rootDir, currentDir, includeCovers) {
  const results = [];
  for (const entry of readdirSync(currentDir)) {
    if (entry.startsWith(".")) continue;
    const full = join(currentDir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      const rel = relative(rootDir, full).split("\\").join("/");
      if (!includeCovers && SKIP_DIRS.has(rel)) continue;
      results.push(...collectFiles(rootDir, full, includeCovers));
    } else {
      const ext = extname(entry).toLowerCase();
      if (ext in MIME_BY_EXT) {
        const key = relative(rootDir, full).split("\\").join("/");
        results.push({ full, key: posix.normalize(key), contentType: MIME_BY_EXT[ext], size: stat.size });
      }
    }
  }
  return results;
}

const { bucket, prefix, dryRun, local, includeCovers } = parseArgs(process.argv.slice(2));
if (!bucket) {
  console.error("Missing bucket name. Pass --bucket <name> or set R2_BUCKET.");
  process.exit(1);
}

const publicDir = resolve(process.cwd(), "public");
const scanDir = prefix ? resolve(publicDir, prefix) : publicDir;
const files = collectFiles(publicDir, scanDir, includeCovers);

if (!files.length) {
  console.log("No binary assets found under", scanDir);
  process.exit(0);
}

const totalMB = (files.reduce((sum, f) => sum + f.size, 0) / (1024 * 1024)).toFixed(2);
console.log(`${dryRun ? "[dry-run] " : ""}Syncing ${files.length} files (${totalMB} MB) -> R2 bucket "${bucket}"`);

for (const file of files) {
  const args = [
    "exec",
    "cf",
    "r2",
    "objects",
    "put",
    file.key,
    "--bucket-name",
    bucket,
    "--file",
    file.full,
    "--content-type",
    file.contentType,
    ...(local ? ["--local"] : []),
  ];
  if (dryRun) {
    console.log(`  PUT ${file.key} (${(file.size / 1024).toFixed(1)} KB, ${file.contentType})`);
    continue;
  }
  console.log(`  Uploading ${file.key} (${(file.size / 1024).toFixed(1)} KB)...`);
  execFileSync("pnpm", args, { stdio: "inherit" });
}

console.log(dryRun ? "Dry run complete." : "R2 sync complete.");
