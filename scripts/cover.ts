import sharp from "sharp";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const logo = await readFile(
  new URL("../public/logo.svg", import.meta.url),
  "utf8",
);
const mark = logo.replace(/<svg[^>]*>/, "").replace("</svg>", "");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="case" x2="0" y2="1">
      <stop stop-color="#e7e7dd"/><stop offset="1" stop-color="#d2d3c8"/>
    </linearGradient>
    <linearGradient id="key" x2="0" y2="1">
      <stop stop-color="#fff"/><stop offset="1" stop-color="#e7e6dd"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#efeee9"/>
  <path d="M64 144h1072M64 552h1072" stroke="#cecec1"/>
  <svg x="64" y="56" width="52" height="52" viewBox="0 0 64 64">${mark}</svg>
  <g font-family="Arial,sans-serif" fill="#252622">
    <text x="132" y="94" font-size="32" font-weight="600" letter-spacing="-1.4">Skills Toolkit</text>
    <text x="62" y="298" font-size="70" font-weight="600" letter-spacing="-3">Скиллы из</text>
    <text x="62" y="375" font-size="70" letter-spacing="-3">материалов сайта.</text>
    <text x="65" y="452" font-size="25" fill="#54564d">Для Codex, Claude и других агентов</text>
  </g>
  <rect x="748" y="192" width="387" height="306" rx="18" fill="url(#case)" stroke="#bebfb2"/>
  <circle cx="767" cy="212" r="3" fill="#87897d"/>
  <circle cx="1116" cy="212" r="3" fill="#87897d"/>
  <rect x="781" y="225" width="321" height="73" rx="7" fill="#272923"/>
  <text x="804" y="270" font-family="monospace" font-size="25" fill="#f4f3ec">SKILL.md</text>
  <circle cx="1074" cy="262" r="6" fill="#fc632b"/>
  <g fill="#bdbeb1"><rect x="783" y="327" width="88" height="63" rx="7"/><rect x="885" y="327" width="88" height="63" rx="7"/></g>
  <g fill="url(#key)" stroke="#c0c1b6"><rect x="783" y="323" width="88" height="62" rx="7"/><rect x="885" y="323" width="88" height="62" rx="7"/></g>
  <g fill="#30332b" font-family="monospace" font-size="20" text-anchor="middle"><text x="827" y="361">.md</text><text x="929" y="361">.zip</text></g>
  <circle cx="1058" cy="354" r="39" fill="#a73d1b"/>
  <circle cx="1058" cy="351" r="37" fill="#e95829" stroke="#fd8053"/>
  <path d="M1048 351h20m-10-10v20" stroke="#fff4ed" stroke-width="2"/>
  <path d="M782 447h318" stroke="#b2b3a8" stroke-width="9" stroke-linecap="round" stroke-dasharray="1 13"/>
  <text x="64" y="590" font-family="monospace" font-size="16" fill="#5f6156">MARKDOWN / REFERENCES / SUBAGENTS</text>
</svg>`;
await writeFile(new URL("../public/og.svg", import.meta.url), svg);
await sharp(Buffer.from(svg))
  .png()
  .toFile(fileURLToPath(new URL("../public/og.png", import.meta.url)));
console.log("OpenGraph cover created: 1200×630");
