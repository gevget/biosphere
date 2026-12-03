import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const sitemapPath = resolve(root, "dist/sitemap.xml");
const xml = await readFile(sitemapPath, "utf8");
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/giu)].map((match) => match[1]
  .replaceAll("&amp;", "&").trim());

if (!urls.length) throw new Error("dist/sitemap.xml contains no public routes");

const results = Array(urls.length);
let cursor = 0;
async function worker() {
  while (cursor < urls.length) {
    const index = cursor;
    cursor += 1;
    const url = urls[index];
    try {
      const response = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(20000) });
      results[index] = { url, status: response.status };
      await response.body?.cancel();
    } catch (error) {
      results[index] = { url, status: 0, error: String(error.message || error) };
    }
  }
}

await Promise.all(Array.from({ length: Math.min(6, urls.length) }, () => worker()));
const failures = results.filter((result) => result.status !== 200);
const report = {
  generatedAt: new Date().toISOString(),
  source: "dist/sitemap.xml",
  pageCount: urls.length,
  uniqueUrls: new Set(urls).size,
  successfulResponses: results.filter((result) => result.status === 200).length,
  failures,
};

await writeFile(resolve(root, "content/LIVE_QA_RESULTS.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ pageCount: report.pageCount, uniqueUrls: report.uniqueUrls, successfulResponses: report.successfulResponses, failures: failures.length, output: "content/LIVE_QA_RESULTS.json" }, null, 2));
if (failures.length) process.exitCode = 1;
