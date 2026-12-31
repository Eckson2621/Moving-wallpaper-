import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const svg = await readFile(new URL("../public/icons/mamu-icon.svg", import.meta.url));
const outputs = [
  ["mamu-icon-180.png", 180, "cover"],
  ["mamu-icon-192.png", 192, "cover"],
  ["mamu-icon-512.png", 512, "cover"],
  ["mamu-icon-maskable-512.png", 512, "cover"],
];

for (const [name, size] of outputs) {
  await sharp(svg, { density: 192 })
    .resize(size, size, { fit: "contain", background: "#100d1c" })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(fileURLToPath(new URL(`../public/icons/${name}`, import.meta.url)));
}

const adminSvg = await readFile(new URL("../public/icons/mamu-super-admin.svg", import.meta.url));
for (const [name, size] of [["mamu-super-admin-192.png", 192], ["mamu-super-admin-512.png", 512]]) {
  await sharp(adminSvg, { density: 192 })
    .resize(size, size, { fit: "contain", background: "#100d1c" })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(fileURLToPath(new URL(`../public/icons/${name}`, import.meta.url)));
}

console.log("Generated MAMU and Super Admin PWA icons.");
