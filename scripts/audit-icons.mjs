import { access, readdir, readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findRepeatedContentIcons, inspectContentIcons } from "./icon-curation.mjs";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
async function listHtml(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const found = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (["node_modules", ".playwright-mcp", ".git"].includes(entry.name)) continue;
      found.push(...await listHtml(resolve(dir, entry.name)));
    } else if (entry.isFile() && entry.name.endsWith(".html")) found.push(resolve(dir, entry.name));
  }
  return found;
}

const distRoot = resolve(root, "dist");
let pageRoot = root;
try { await access(distRoot); pageRoot = distRoot; } catch {}
const pages = await listHtml(pageRoot);
const failures = [];
const assetRefs = new Set();
let semanticIconCount = 0;
for (const file of pages) {
  const html = await readFile(file, "utf8");
  const kind = relative(pageRoot, file).toLowerCase() === "index.html" ? "inline" : "mask";
  const icons = inspectContentIcons(html, kind);
  semanticIconCount += icons.length;
  const repeated = await findRepeatedContentIcons(html, root, kind);
  if (repeated.length) failures.push({ page: relative(pageRoot, file), repeated });
  if (kind === "mask") {
    for (const match of html.matchAll(/--ip-icon\s*:\s*url\((?:["']?)([^)'"\s]+)/gu)) {
      const fileName = match[1].split("/").at(-1);
      if (fileName?.endsWith(".svg")) assetRefs.add(fileName);
    }
  }
}

const missingAssets = [];
for (const name of assetRefs) {
  try { await readFile(resolve(root, "public/icons", name)); } catch { missingAssets.push(name); }
}
const iconFiles = (await readdir(resolve(root, "public/icons"))).filter((name) => name.endsWith(".svg"));
const outOfSpecIcons = [];
for (const name of iconFiles) {
  const svg = await readFile(resolve(root, "public/icons", name), "utf8");
  const width = svg.match(/(?:^|\s)width="(\d+)"/u)?.[1];
  const height = svg.match(/(?:^|\s)height="(\d+)"/u)?.[1];
  const strokeWidth = svg.match(/\bstroke-width="([^"]+)"/u)?.[1];
  if (width !== "20" || height !== "20" || (strokeWidth && strokeWidth !== "1")) {
    outOfSpecIcons.push({ name, width, height, strokeWidth: strokeWidth || "filled" });
  }
}
const report = {
  htmlPages: pages.length,
  semanticIcons: semanticIconCount,
  uniqueAcrossEachPage: failures.length === 0,
  pagesWithRepeatedSemanticIcons: failures,
  iconAssets: iconFiles.length,
  outOfSpecIcons,
  localMaskAssets: assetRefs.size,
  missingMaskAssets: missingAssets,
};
console.log(JSON.stringify(report, null, 2));
if (failures.length || report.missingMaskAssets.length || outOfSpecIcons.length) process.exitCode = 1;
