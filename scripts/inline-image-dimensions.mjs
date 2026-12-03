import { access, readdir, readFile, writeFile } from "node:fs/promises";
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

function responsiveSizes(raw, src = "") {
  const classes = raw.match(/\bclass\s*=\s*["']([^"']+)["']/iu)?.[1] || "";
  if (src.includes("bd-home-hero-woman")) return "(min-width: 1240px) 520px, (min-width: 992px) 42vw, 100vw";
  if (classes.includes("visual-slot--hero")) return "(min-width: 1240px) 520px, (min-width: 992px) 42vw, 100vw";
  if (classes.includes("ip-visual__asset")) return "(min-width: 1200px) 42vw, (min-width: 768px) 48vw, 100vw";
  if (classes.includes("ip-reading-figure")) return "(min-width: 1200px) 30vw, (min-width: 768px) 42vw, 100vw";
  if (classes.includes("ip-image-slot__asset")) return "(min-width: 1200px) 34vw, (min-width: 768px) 48vw, 100vw";
  return "(min-width: 1200px) 34vw, (min-width: 768px) 48vw, 100vw";
}

function setAttribute(tag, name, value) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const attribute = new RegExp(`\\b${escapedName}\\s*=\\s*(["'])[^"']*\\1`, "iu");
  if (attribute.test(tag)) return tag.replace(attribute, `${name}="${value}"`);
  return tag.replace(/\s*\/?>$/u, (ending) => ` ${name}="${value}"${ending.trimStart()}`);
}

function updatePictureSizes(html) {
  return html.replace(/<picture\b[^>]*>[\s\S]*?<\/picture>/giu, (picture) => {
    const image = picture.match(/<img\b[^>]*>/iu)?.[0];
    const src = image?.match(/\bsrc\s*=\s*["']([^"']+)["']/iu)?.[1] || "";
    if (!image || !src || !/data-responsive-image/iu.test(image)) return picture;
    const sizes = responsiveSizes(image, src);
    return picture.replace(/<source\b[^>]*>/iu, (source) => setAttribute(source, "sizes", sizes))
      .replace(/<img\b[^>]*>/iu, (img) => setAttribute(img, "sizes", sizes));
  });
}

async function responsiveSrcset(source, targetRoot, size) {
  if (!source || !/\.png(?:[?#]|$)/iu.test(source)) return "";
  const pathname = decodeURIComponent(source.split(/[?#]/u)[0]).replace(/^\/biosphere(?=\/)/u, "");
  const original = resolve(targetRoot, pathname.startsWith("/") ? pathname.slice(1) : pathname);
  const imageRoot = resolve(targetRoot, "public/images/renders");
  if (!original.startsWith(`${imageRoot}${sep}`)) return "";
  const basename = original.slice(imageRoot.length + 1, -4);
  const output = [];
  for (const width of [480, 640, 960, 1280, 1600, 1920]) {
    if (width > size.width) continue;
    const file = resolve(imageRoot, "optimized", `${basename}-${width}.webp`);
    try { await access(file); output.push(`${source.replace(/^\/biosphere(?=\/)/u, "").replace(/\.png(?:[?#].*)?$/iu, "").replace(/\/renders\//u, "/renders/optimized/")}-${width}.webp ${width}w`); }
    catch {}
  }
  const preferred = Math.min(size.width, 1920);
  if (preferred > 0) {
    const file = resolve(imageRoot, "optimized", `${basename}-${preferred}.webp`);
    try { await access(file); output.push(`${source.replace(/^\/biosphere(?=\/)/u, "").replace(/\.png(?:[?#].*)?$/iu, "").replace(/\/renders\//u, "/renders/optimized/")}-${preferred}.webp ${preferred}w`); }
    catch {}
  }
  return [...new Set(output)].join(", ");
}

export async function inlineImageDimensions(targetRoot = root) {
  const files = await htmlFiles(resolve(targetRoot));
  const cache = new Map();
  let imagesUpdated = 0;
  const imagesWithoutSourceDimensions = [];
  for (const path of files) {
    const original = await readFile(path, "utf8");
    const source = updatePictureSizes(original);
    const updated = [];
    let changed = source !== original;
    for (const match of source.matchAll(/<img\b[^>]*>/giu)) {
      const raw = match[0];
      const src = raw.match(/\bsrc\s*=\s*["']([^"']+)["']/iu)?.[1];
      const hasWidth = /\bwidth\s*=\s*["']?\d+/iu.test(raw);
      const hasHeight = /\bheight\s*=\s*["']?\d+/iu.test(raw);
      if (raw.includes("data-responsive-image")) {
        updated.push(raw);
        continue;
      }
      const isRenderPng = /\.png(?:[?#]|$)/iu.test(src || "") && /\/public\/images\/renders\//iu.test(src || "");
      if (hasWidth && hasHeight && !isRenderPng) {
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
      const srcset = await responsiveSrcset(src, resolve(targetRoot), size);
      if (srcset) {
        attrs += ' data-responsive-image="true"';
        const sizes = responsiveSizes(raw, src);
        updated.push(`<picture class="responsive-picture"><source type="image/webp" srcset="${srcset}" sizes="${sizes}" /><img ${attrs}${selfClosing ? " />" : ">"}</picture>`);
        imagesUpdated += 1;
        changed = true;
      } else {
        updated.push(`<img ${attrs}${selfClosing ? " />" : ">"}`);
        if (!hasWidth || !hasHeight) {
          imagesUpdated += 1;
          changed = true;
        }
      }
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
