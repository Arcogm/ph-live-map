// Render a PNG as ASCII so a screenshot can be checked without opening it.
//   node tools/ascii-preview.mjs <file.png> [cols]

import { readFileSync } from "node:fs";
import { PNG } from "pngjs";

const png = PNG.sync.read(readFileSync(process.argv[2]));
const { width, height, data } = png;
const BG = [0x0b, 0x0f, 0x14];

const at = (x, y) => {
  const i = (width * y + x) << 2;
  return [data[i], data[i + 1], data[i + 2]];
};
const dist = (c) => Math.max(...c.map((v, i) => Math.abs(v - BG[i])));

const cols = Number(process.argv[3] ?? 100);
const rows = Math.round((cols * height) / width / 2.1);
const chars = " .:-=+*#%@";

let out = "";
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    const x0 = Math.floor((c * width) / cols);
    const x1 = Math.max(x0 + 1, Math.floor(((c + 1) * width) / cols));
    const y0 = Math.floor((r * height) / rows);
    const y1 = Math.max(y0 + 1, Math.floor(((r + 1) * height) / rows));
    let sum = 0;
    let n = 0;
    for (let y = y0; y < y1; y += 2) {
      for (let x = x0; x < x1; x += 2) {
        sum += dist(at(x, y));
        n++;
      }
    }
    const avg = sum / n;
    out += chars[Math.min(chars.length - 1, Math.floor((avg / 40) * (chars.length - 1)))];
  }
  out += "\n";
}
console.log(out);
