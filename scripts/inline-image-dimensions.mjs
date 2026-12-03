import { readdir, readFile, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));

async function htmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if ([".git", "dist", "node_modules", ".playwright-mcp"].includes(entry.name)) continue;
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await htmlFiles(path));
    else if (entry.isFile() && entry.name.endsWith(".html")) files.push(path);
  }
  return files;
}

function dimensionsFromSvg(source) {
  const width = Number(source.match(/\bwidth="([\d.]+)/iu)?.[1]);
  const height = Number(source.match(/\bheight="([\d.]+)/iu)?.[1]);
  if (width > 0 && height > 0) return { width: Math.round(width), height: Math.round(height) };
  const viewBox = source.match(/\bviewBox="[\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)"/iu);
  if (!viewBox) return null;
  return { width: Math.round(Number(viewBox[1])), height: Math.round(Number(viewBox[2])) };
}

async function imageDimensions(source, cache) {
  if (!source || /^(?:https?:|data:|blob:|#)/iu.test(source)) return null;
  const pathname = decodeURIComponent(source.split(/[?#]/u)[0]).replace(/^\/biosphere(?=\/)/u, "");
  const path = resolve(root, pathname.startsWith("/") ? pathname.slice(1) : pathname);
  if (path !== root && !path.startsWith(`${root}${sep}`)) return null;
  if (cache.has(path)) return cache.get(path);
  let result = null;
  try {
    const bytes = await readFile(path);
    if (extname(path).toLowerCase() === ".png" && bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
      result = { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
    } else if (extname(path).toLowerCase() === ".svg") {
      result = dimensionsFromSvg(bytes.toString("utf8"));
    }
  } catch {}
  cache.set(path, result);
  return result;
}

export async function inlineImageDimensions(targetRoot = root) {
  const files = await htmlFiles(resolve(targetRoot));
  const cache = new Map();
  let imagesUpdated = 0;
  const imagesWithoutSourceDimensions = [];
  for (const path of files) {
    const source = await readFile(path, "utf8");
    const updated = [];
    let changed = false;
    for (const match of source.matchAll(/<img\b[^>]*>/giu)) {
      const raw = match[0];
      const src = raw.match(/\bsrc\s*=\s*["']([^"']+)["']/iu)?.[1];
      const hasWidth = /\bwidth\s*=\s*["']?\d+/iu.test(raw);
      const hasHeight = /\bheight\s*=\s*["']?\d+/iu.test(raw);
      if (hasWidth && hasHeight) {
        updated.push(raw);
        continue;
      }
      const size = await imageDimensions(src, cache);
      if (!size?.width || !size?.height) {
        imagesWithoutSourceDimensions.push({ page: path.slice(root.length + 1), src: src || "" });
        updated.push(raw);
        continue;
      }
      const selfClosing = /\/\s*>$/u.test(raw);
      let attrs = raw.slice(4, selfClosing ? raw.lastIndexOf("/") : -1).trim();
      if (!hasWidth) attrs += ` width="${size.width}"`;
      if (!hasHeight) attrs += ` height="${size.height}"`;
      updated.push(`<img ${attrs}${selfClosing ? " />" : ">"}`);
      imagesUpdated += 1;
      changed = true;
    }
    if (changed) {
      let cursor = 0;
      const contents = source.replace(/<img\b[^>]*>/giu, (raw) => {
        const replacement = updated[cursor] ?? raw;
        cursor += 1;
        return replacement;
      });
      await writeFile(path, contents, "utf8");
    }
  }
  return { htmlPages: files.length, imagesUpdated, imagesWithoutSourceDimensions };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log(JSON.stringify(await inlineImageDimensions(), null, 2));
}
