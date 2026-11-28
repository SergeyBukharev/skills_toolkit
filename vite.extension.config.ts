import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { defineConfig, type Plugin } from "vite";

function extensionAssets(): Plugin {
  const iconSizes = [16, 32, 48, 128];
  return {
    name: "extension-assets",
    async generateBundle() {
      const [manifest, logo] = await Promise.all([
        readFile(new URL("./extension/manifest.json", import.meta.url)),
        readFile(new URL("./public/logo.svg", import.meta.url)),
      ]);
      this.emitFile({ type: "asset", fileName: "manifest.json", source: manifest });
      await Promise.all(iconSizes.map(async (size) => {
        const artwork = size === 128 ? 96 : size;
        let icon = await sharp(logo, { density: 192 }).resize(artwork, artwork).png().toBuffer();
        if (artwork !== size) {
          icon = await sharp(icon).extend({
            top: 16, right: 16, bottom: 16, left: 16,
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          }).png().toBuffer();
        }
        this.emitFile({ type: "asset", fileName: `icons/icon-${size}.png`, source: icon });
      }));
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL("./extension/", import.meta.url)),
  base: "./",
  plugins: [extensionAssets()],
  build: {
    outDir: fileURLToPath(new URL("./dist-extension/", import.meta.url)),
    emptyOutDir: true,
    target: "chrome109",
    sourcemap: false,
    modulePreload: { polyfill: false },
  },
});
