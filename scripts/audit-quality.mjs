import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const site = resolve(root, "dist");
const basePath = "/biosphere";

async function filesUnder(directory) {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if ([".git", "node_modules", ".playwright-mcp", "artifacts"].includes(entry.name)) continue;
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) found.push(...await filesUnder(path));
    else if (entry.isFile()) found.push(path);
  }
  return found;
}

function attr(tag, name) {
  return tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "iu"))?.[1] || "";
}

function imageHasAccessibleContext(html, imageIndex, imageLength) {
  const voidElements = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
  const stack = [];
  for (const token of html.slice(0, imageIndex).matchAll(/<\/?([a-z][\w:-]*)\b[^>]*>/giu)) {
    const tagName = token[1].toLowerCase();
    if (token[0].startsWith("</")) {
      for (let index = stack.length - 1; index >= 0; index -= 1) {
        if (stack[index].tagName === tagName) { stack.length = index; break; }
      }
    } else if (!voidElements.has(tagName) && !token[0].endsWith("/>")) {
      stack.push({ tagName, source: token[0] });
    }
  }
  if (stack.some(({ source }) => /\baria-hidden=["']true["']/iu.test(source) || (/\brole=["']img["']/iu.test(source) && (/\baria-label=["'][^"']+["']/iu.test(source) || /\baria-labelledby=["'][^"']+["']/iu.test(source))))) return true;
  const link = [...stack].reverse().find(({ tagName }) => tagName === "a");
  if (!link) return false;
  const linkEnd = html.indexOf("</a>", imageIndex + imageLength);
  if (linkEnd < 0) return false;
  return decodeHtml(html.slice(imageIndex + imageLength, linkEnd).replace(/<[^>]*>/gu, " ")).trim().length > 0;
}

function decodeHtml(text) {
  return text.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&nbsp;", " ");
}

function fileForUrl(url) {
  const pathname = decodeURIComponent(url.split(/[?#]/u)[0]);
  if (!pathname.startsWith(`${basePath}/`)) return null;
  let local = pathname.slice(basePath.length + 1);
  if (!local || local.endsWith("/")) local += "index.html";
  const candidate = resolve(site, local);
  return candidate === site || candidate.startsWith(`${site}${sep}`) ? candidate : null;
}

async function existsPageOrAsset(url) {
  const target = fileForUrl(url);
  if (!target) return false;
  try {
    if ((await stat(target)).isDirectory()) return Boolean(await stat(resolve(target, "index.html")));
    return (await stat(target)).isFile();
  } catch { return false; }
}

const pages = (await filesUnder(site)).filter((path) => extname(path).toLowerCase() === ".html");
const errors = [];
const warnings = [];
const titles = new Map();
const pageRecords = [];
let internalLinkCount = 0;
let imageCount = 0;
let responsiveImageCount = 0;
let decorativeImageCount = 0;
let structuredDataCount = 0;
let articleCount = 0;

for (const page of pages) {
  const html = await readFile(page, "utf8");
  const route = `/${relative(site, page).split(sep).join("/").replace(/(?:^|\/)index\.html$/u, "")}`.replace(/\/$/u, "/");
  const title = decodeHtml(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/iu)?.[1]?.replace(/<[^>]*>/gu, "").trim() || "");
  const description = decodeHtml(html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/iu)?.[1] || "");
  const canonical = attr(html.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/iu)?.[0] || "", "href");
  const h1Count = [...html.matchAll(/<h1\b/giu)].length;
  const lang = attr(html.match(/<html\b[^>]*>/iu)?.[0] || "", "lang");
  const headingText = decodeHtml([...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/giu)].map((match) => match[1].replace(/<[^>]*>/gu, " ")).join(" ")).replace(/\s+/gu, " ").trim();

  if (!title) errors.push({ route, kind: "missing-title" });
  if (title && titles.has(title)) errors.push({ route, kind: "duplicate-title", other: titles.get(title), title });
  if (title) titles.set(title, route);
  if (!description || description.length < 50) errors.push({ route, kind: "missing-or-short-description", length: description.length });
  if (h1Count !== 1) errors.push({ route, kind: "h1-count", count: h1Count });
  if (!headingText) errors.push({ route, kind: "empty-h1" });
  if (lang !== "ru") errors.push({ route, kind: "document-language", lang });
  if (!canonical.startsWith("https://gevget.github.io/biosphere/")) errors.push({ route, kind: "canonical", canonical });
  const ids = new Set([...html.matchAll(/\bid=["']([^"']+)["']/giu)].map((match) => match[1]));
  for (const match of html.matchAll(/\bhref=["'](#[^"']+)["']/giu)) {
    const id = decodeURIComponent(match[1].slice(1));
    if (id && !ids.has(id)) errors.push({ route, kind: "missing-anchor-target", target: id });
  }

  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/giu)) {
    try {
      const data = JSON.parse(match[1]);
      structuredDataCount += 1;
      const types = Array.isArray(data["@graph"]) ? data["@graph"].map((item) => item["@type"]) : [data["@type"]];
      if (types.flat().includes("Article")) articleCount += 1;
    } catch (error) { errors.push({ route, kind: "invalid-json-ld", message: String(error.message) }); }
  }

  for (const match of html.matchAll(/<img\b[^>]*>/giu)) {
    const imageTag = match[0];
    const src = attr(imageTag, "src");
    imageCount += 1;
    if (!attr(imageTag, "alt")) {
      if (/aria-hidden=["']true["']/iu.test(imageTag) || imageHasAccessibleContext(html, match.index, imageTag.length)) decorativeImageCount += 1;
      else warnings.push({ route, kind: "image-alt-empty-or-missing", src });
    }
    if (!attr(imageTag, "width") || !attr(imageTag, "height")) warnings.push({ route, kind: "image-dimensions-missing", src });
    if (imageTag.includes("data-responsive-image")) responsiveImageCount += 1;
    if (src.startsWith(`${basePath}/`) && !(await existsPageOrAsset(src))) errors.push({ route, kind: "missing-image", src });
  }

  for (const candidate of html.matchAll(/\bsrcset=["']([^"']+)["']/giu)) {
    for (const part of candidate[1].split(",")) {
      const url = part.trim().split(/\s+/u)[0];
      if (url.startsWith(`${basePath}/`) && !(await existsPageOrAsset(url))) errors.push({ route, kind: "missing-srcset-image", src: url });
    }
  }

  for (const match of html.matchAll(/\b(?:href|src|action|poster|formaction)=["']([^"']+)["']/giu)) {
    const url = decodeHtml(match[1]);
    if (url.startsWith(`${basePath}/`)) {
      internalLinkCount += 1;
      if (!(await existsPageOrAsset(url))) errors.push({ route, kind: "missing-local-target", url });
    } else if (url.startsWith("/") && !url.startsWith("//")) {
      errors.push({ route, kind: "unprefixed-root-url", url });
    }
  }

  const readableText = decodeHtml(html.replace(/<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/giu, " ").replace(/<[^>]*>/gu, " ").replace(/\s+/gu, " "));
  if (/\b(?:демо(?:-данные)?|заглушка|placeholder)\b/iu.test(readableText)) warnings.push({ route, kind: "visible-prototype-label" });
  if (/\b(?:16x9|3x2|4x5|1280\s*[x×]\s*720|добавить изображение|место для изображения)\b/iu.test(readableText)) warnings.push({ route, kind: "visible-technical-image-note" });
  if (/<a\b[^>]*>\s*(?:<svg\b[^>]*>[\s\S]*?<\/svg>\s*)?<\/a>/iu.test(html)) warnings.push({ route, kind: "empty-link" });
  pageRecords.push({ route, title, h1: headingText, descriptionLength: description.length });
}

const report = {
  generatedAt: new Date().toISOString(),
  source: "dist/ after npm run build:catalog && npm run build:pages",
  pageCount: pages.length,
  internalReferencesChecked: internalLinkCount,
  images: imageCount,
  responsiveImages: responsiveImageCount,
  decorativeImages: decorativeImageCount,
  jsonLdBlocks: structuredDataCount,
  articleSchemas: articleCount,
  errors,
  warnings,
  pageRecords,
};
await writeFile(resolve(root, "content/QUALITY_AUDIT_RESULTS.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ pages: report.pageCount, internalReferencesChecked: internalLinkCount, images: imageCount, responsiveImages: responsiveImageCount, decorativeImages: decorativeImageCount, jsonLdBlocks: structuredDataCount, articleSchemas: articleCount, errors: errors.length, warnings: warnings.length, output: "content/QUALITY_AUDIT_RESULTS.json" }, null, 2));
if (errors.length) process.exitCode = 1;
