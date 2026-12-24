import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fontsDir = resolve(__dirname, "../fonts");

let regularBuf;
let boldBuf;

async function loadFonts() {
  if (!regularBuf) {
    regularBuf = await readFile(resolve(fontsDir, "JetBrainsMono-Regular.ttf"));
  }
  if (!boldBuf) {
    boldBuf = await readFile(resolve(fontsDir, "JetBrainsMono-Bold.ttf"));
  }
}

export async function buildEmbeddedFontCss(textContent) {
  await loadFonts();
  const uniqueChars = [...new Set((" " + textContent).split(""))].join("");

  const [regWoff2, boldWoff2] = await Promise.all([
    subsetFont(regularBuf, uniqueChars, { targetFormat: "woff2" }),
    subsetFont(boldBuf, uniqueChars, { targetFormat: "woff2" }),
  ]);

  return `
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 400;
      src: url(data:font/woff2;base64,${regWoff2.toString("base64")}) format('woff2');
    }
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 700;
      src: url(data:font/woff2;base64,${boldWoff2.toString("base64")}) format('woff2');
    }
  `;
}
