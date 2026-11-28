import { readFile, writeFile, readdir, mkdir, copyFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("dist");
const assets = {};
async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(file);
    else assets["/" + path.relative(root, file).replaceAll("\\", "/")] = (await readFile(file)).toString("base64");
  }
}
await collect(root);
const source = await readFile("worker/index.js", "utf8");
await mkdir("dist/server", { recursive: true });
await writeFile("dist/server/index.js", source.replace("__ASSETS__", JSON.stringify(assets)));
await mkdir("dist/.openai", { recursive: true });
await copyFile(".openai/hosting.json", "dist/.openai/hosting.json");
