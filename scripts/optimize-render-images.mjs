import { access, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const execFileAsync = promisify(execFile);
const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const sourceDirectory = resolve(root, "public/images/renders");
const outputDirectory = resolve(sourceDirectory, "optimized");
const widths = [480, 640, 960, 1280, 1600, 1920];

async function dimensions(path) {
  const buffer = await readFile(path);
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

async function imageFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === "optimized") continue;
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await imageFiles(path));
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".png")) files.push(path);
  }
  return files;
}

export async function optimizeRenderImages() {
  await mkdir(outputDirectory, { recursive: true });
  const files = await imageFiles(sourceDirectory);
  let variantsCreated = 0;
  let originalBytes = 0;
  let optimizedBytes = 0;
  const skipped = [];
  for (let index = 0; index < files.length; index += 1) {
    const source = files[index];
    const size = await dimensions(source);
    if (!size) { skipped.push(source.slice(sourceDirectory.length + 1)); continue; }
    originalBytes += (await stat(source)).size;
    const basename = source.slice(sourceDirectory.length + 1, -4).replaceAll("\\", "/");
    const targets = [...new Set([...widths.filter((width) => width < size.width), size.width <= 1920 ? size.width : 1920])].sort((a, b) => a - b);
    for (const width of targets) {
      const output = resolve(outputDirectory, `${basename}-${width}.webp`);
      let upToDate = false;
      try { upToDate = (await stat(output)).mtimeMs >= (await stat(source)).mtimeMs; } catch {}
      if (!upToDate) {
        await mkdir(dirname(output), { recursive: true });
        await execFileAsync("magick", [source, "-strip", "-resize", `${width}x`, "-define", "webp:method=6", "-define", "webp:alpha-quality=100", "-quality", "92", output], { windowsHide: true });
        variantsCreated += 1;
      }
      optimizedBytes += (await stat(output)).size;
    }
    if ((index + 1) % 20 === 0 || index === files.length - 1) process.stdout.write(`Optimized ${index + 1}/${files.length} source renders\n`);
  }
  const report = {
    format: "WebP, lossy quality 92, alpha quality 100; original PNG remains as fallback",
    sourceImages: files.length,
    responsiveVariants: variantsCreated,
    originalBytes,
    webpBytes: optimizedBytes,
    estimatedBytesSaved: Math.max(0, originalBytes - optimizedBytes),
    skipped,
  };
  await writeFile(resolve(root, "content/IMAGE_OPTIMIZATION_REPORT.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log(JSON.stringify(await optimizeRenderImages(), null, 2));
}
