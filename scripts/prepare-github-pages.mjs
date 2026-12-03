import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const output = resolve(root, "dist");
const basePath = "/biosphere";
const entries = [
  "index.html",
  "styles.css",
  "client-ready.css",
  "inner-page-system.css",
  "inner-page-patterns.css",
  "inner-pages.css",
  "app.js",
  "inner-pages.js",
  "logo new.svg",
  "logo new mobile.svg",
  "about",
  "contacts",
  "doctors",
  "journal",
  "prices",
  "privacy",
  "public",
  "services",
  "works",
];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const entry of entries) {
  const source = resolve(root, entry);
  try {
    await stat(source);
  } catch {
    throw new Error(`Missing site entry: ${entry}`);
  }
  const researchDirectory = resolve(root, "doctors", "research");
  await cp(source, resolve(output, entry), {
    recursive: true,
    filter: (candidate) => entry !== "doctors"
      || (candidate !== researchDirectory && !candidate.startsWith(`${researchDirectory}${sep}`)),
  });
}

async function collectFiles(directory) {
  const children = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const child of children) {
    const path = resolve(directory, child.name);
    if (child.isDirectory()) files.push(...await collectFiles(path));
    else files.push(path);
  }
  return files;
}

const localRootReference = /((?:href|src|action|poster|formaction)\s*=\s*["'])\/(?!\/)/giu;
const cssRootReference = /(url\(\s*["']?)\/(?!\/)/giu;
const importRootReference = /(@import\s+["'])\/(?!\/)/giu;
const localHtmlUrl = /(?:href|src|action|poster|formaction)\s*=\s*["'](\/biosphere\/[^"']*)["']/giu;
const localCssUrl = /url\(\s*["']?(\/biosphere\/[^)'"\s]+)/giu;
let rewrittenReferences = 0;
let htmlPages = 0;
const brokenLocalUrls = [];

async function checkLocalUrl(url, source) {
  const pathname = decodeURIComponent(url.slice(`${basePath}/`.length).split(/[?#]/u)[0]);
  let target = resolve(output, pathname || "index.html");
  if (target !== output && !target.startsWith(`${output}${sep}`)) {
    brokenLocalUrls.push({ source: source.slice(output.length + 1).split(sep).join("/"), url });
    return;
  }
  try {
    if ((await stat(target)).isDirectory()) target = resolve(target, "index.html");
    if (!(await stat(target)).isFile()) throw new Error("not a file");
  } catch {
    brokenLocalUrls.push({ source: source.slice(output.length + 1).split(sep).join("/"), url });
  }
}

for (const file of await collectFiles(output)) {
  const extension = extname(file).toLowerCase();
  if (![".html", ".css", ".js"].includes(extension)) continue;
  let contents = await readFile(file, "utf8");
  if (extension === ".html") htmlPages += 1;

  contents = contents.replace(localRootReference, (_, prefix) => {
    rewrittenReferences += 1;
    return `${prefix}${basePath}/`;
  });
  contents = contents.replace(cssRootReference, (_, prefix) => {
    rewrittenReferences += 1;
    return `${prefix}${basePath}/`;
  });
  contents = contents.replace(importRootReference, (_, prefix) => {
    rewrittenReferences += 1;
    return `${prefix}${basePath}/`;
  });
  contents = contents.replace(/(srcset\s*=\s*["'])([^"']+)(["'])/giu, (_match, opening, candidates, closing) => {
    const rewritten = candidates.split(",").map((candidate) => {
      const [url, ...descriptors] = candidate.trim().split(/\s+/u);
      const target = url.startsWith("/") && !url.startsWith("//") && !url.startsWith(`${basePath}/`) ? `${basePath}${url}` : url;
      return [target, ...descriptors].join(" ");
    }).join(", ");
    rewrittenReferences += 1;
    return `${opening}${rewritten}${closing}`;
  });

  if (extension === ".html" || extension === ".css") {
    const matcher = extension === ".html" ? localHtmlUrl : localCssUrl;
    for (const match of contents.matchAll(matcher)) await checkLocalUrl(match[1], file);
  }
  if (extension === ".html") {
    for (const match of contents.matchAll(/\bsrcset\s*=\s*["']([^"']+)["']/giu)) {
      for (const candidate of match[1].split(",")) {
        const url = candidate.trim().split(/\s+/u)[0];
        if (url.startsWith(`${basePath}/`)) await checkLocalUrl(url, file);
      }
    }
  }

  await writeFile(file, contents, "utf8");
}

const sitemapPages = (await collectFiles(output))
  .filter((file) => extname(file).toLowerCase() === ".html")
  .map((file) => {
    const route = file.slice(output.length + 1).split(sep).join("/");
    const path = route === "index.html" ? "" : route.replace(/index\.html$/u, "");
    return `  <url><loc>https://gevget.github.io${basePath}/${path}</loc></url>`;
  });
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapPages.join("\n")}\n</urlset>\n`;
await writeFile(resolve(output, "sitemap.xml"), sitemap, "utf8");
await writeFile(resolve(output, "robots.txt"), `User-agent: *\nAllow: /biosphere/\nSitemap: https://gevget.github.io/biosphere/sitemap.xml\n`, "utf8");

for (const file of (await collectFiles(output)).filter((path) => extname(path).toLowerCase() === ".html")) {
  let contents = await readFile(file, "utf8");
  const route = file.slice(output.length + 1).split(sep).join("/");
  const path = route === "index.html" ? "" : route.replace(/index\.html$/u, "");
  const canonical = `https://gevget.github.io${basePath}/${path}`;
  if (!/rel=["']sitemap["']/iu.test(contents)) {
    contents = contents.replace(/<head\b[^>]*>/iu, (opening) => `${opening}\n    <link rel="sitemap" type="application/xml" href="${basePath}/sitemap.xml">`);
  }
  if (!/rel=["']canonical["']/iu.test(contents)) {
    contents = contents.replace(/<head\b[^>]*>/iu, (opening) => `${opening}\n    <link rel="canonical" href="${canonical}">`);
  }
  await writeFile(file, contents, "utf8");
}

const checks = await Promise.all((await collectFiles(output))
  .filter((file) => extname(file).toLowerCase() === ".html")
  .map(async (file) => {
    const contents = await readFile(file, "utf8");
    const unprefixedHtml = /(?:href|src|action|poster|formaction)\s*=\s*["']\/(?!biosphere(?:\/|["'#?])|\/)/iu.test(contents);
    const unprefixedCss = /url\(\s*["']?\/(?!biosphere(?:\/|["'#?])|\/)/iu.test(contents);
    return unprefixedHtml || unprefixedCss ? file.slice(output.length + 1).split(sep).join("/") : null;
  }));
const failures = checks.filter(Boolean);

console.log(JSON.stringify({ output: "dist/", basePath: `${basePath}/`, htmlPages, rewrittenReferences, brokenLocalUrls: brokenLocalUrls.length }, null, 2));
if (failures.length || brokenLocalUrls.length) {
  console.error(`Unprefixed local URLs remain in: ${failures.join(", ")}`);
  if (brokenLocalUrls.length) console.error(JSON.stringify(brokenLocalUrls.slice(0, 40), null, 2));
  process.exitCode = 1;
}
