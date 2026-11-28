import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import JSZip from "jszip";

const source = new URL("../dist-extension/", import.meta.url);
const destination = new URL("../dist-extension-store/", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("manifest.json", source), "utf8"));
if (manifest.manifest_version !== 3 || !manifest.action?.default_popup) {
  throw new Error("Expected a built Manifest V3 extension with a popup.");
}

const zip = new JSZip();
const archiveDate = new Date("2000-01-01T00:00:00Z");
async function addFiles(directory, prefix = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const path = prefix + entry.name;
    const file = new URL(entry.name + (entry.isDirectory() ? "/" : ""), directory);
    if (entry.isDirectory()) await addFiles(file, path + "/");
    if (entry.isFile()) zip.file(path, await readFile(file), { date: archiveDate, createFolders: false });
  }
}
await addFiles(source);
for (const path of [manifest.action.default_popup, ...Object.values(manifest.icons)]) {
  if (!zip.file(path)) throw new Error(`Missing from extension build: ${path}`);
}

await mkdir(destination, { recursive: true });
await writeFile(new URL("skills-toolkit-extension.zip", destination),
  await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
console.log("Chrome Web Store package: dist-extension-store/skills-toolkit-extension.zip");
