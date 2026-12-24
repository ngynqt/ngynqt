import http from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, resolve, extname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const port = Number(process.env.PORT || 4321);

function buildHtml(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const renderColumn = (theme) => {
    const bg = theme === "dark" ? "#0d1117" : "#ffffff";
    const fg = theme === "dark" ? "#f0f6fc" : "#1f2328";
    const border = theme === "dark" ? "#30363d" : "#d0d7de";

    const projectPairs = [];
    for (let i = 0; i < projects.length; i += 2) {
      const a = `<a href="${projects[i].url}" target="_blank" style="width:49%;display:inline-block;"><img src="/profile/cards/project-${i}-${theme}.svg" style="width:100%;display:block;" alt="${projects[i].name}"/></a>`;
      const b = projects[i + 1]
        ? `<a href="${projects[i + 1].url}" target="_blank" style="width:49%;display:inline-block;"><img src="/profile/cards/project-${i + 1}-${theme}.svg" style="width:100%;display:block;" alt="${projects[i + 1].name}"/></a>`
        : "";
      projectPairs.push(`<div class="row">${a}${b}</div>`);
    }

    const linkRow = links
      .map(
        (l, i) =>
          `<a href="${l.url}" target="_blank" style="width:23.5%;display:inline-block;"><img src="/profile/cards/link-${i}-${theme}.svg" style="width:100%;display:block;" alt="${l.label}"/></a>`
      )
      .join("");

    return `
      <section class="panel" style="background:${bg};color:${fg};border:1px solid ${border};">
        <div class="badge">${theme.toUpperCase()} MODE (GitHub README width: 896px)</div>
        <div class="readme">
          <img src="/profile/cards/header-${theme}.svg" class="full" alt="Header"/>
          <img src="/profile/cards/about-${theme}.svg" class="full" alt="About"/>
          <img src="/profile/cards/stack-${theme}.svg" class="full" alt="Stack"/>
          <div class="row">
            <img src="/profile/cards/stats-${theme}.svg" class="half" alt="Stats"/>
            <img src="/profile/cards/languages-${theme}.svg" class="half" alt="Languages"/>
          </div>
          <img src="/profile/cards/streak-${theme}.svg" class="full" alt="Streak"/>
          <img src="/profile/cards/projects-header-${theme}.svg" class="full" alt="Projects"/>
          ${projectPairs.join("")}
          <div class="row">${linkRow}</div>
          <img src="/profile/cards/footer-${theme}.svg" class="full" alt="Footer"/>
        </div>
      </section>
    `;
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <title>${config.shortName} · GitHub Profile Cards Preview</title>
  <style>
    body { margin: 0; padding: 24px; font-family: system-ui, sans-serif; background: #161b22; color: #e6edf3; }
    h1 { text-align: center; font-size: 18px; margin: 0 0 20px; font-weight: 600; }
    .stack { display: flex; flex-direction: column; gap: 32px; align-items: center; }
    .panel { width: 100%; max-width: 944px; padding: 24px; border-radius: 12px; box-sizing: border-box; }
    .badge { font-size: 12px; font-weight: 700; letter-spacing: 0.06em; margin-bottom: 16px; opacity: 0.75; }
    .readme { max-width: 896px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
    .full { width: 100%; display: block; }
    .row { display: flex; justify-content: space-between; gap: 1.5%; }
    .half { width: 49%; display: block; }
  </style>
</head>
<body>
  <h1>GitHub Profile README Preview — Light &amp; Dark</h1>
  <div class="stack">
    ${renderColumn("dark")}
    ${renderColumn("light")}
  </div>
</body>
</html>`;
}

const MIME = {
  ".svg": "image/svg+xml; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  try {
    if (urlPath === "/") {
      const config = JSON.parse(await readFile(resolve(__dirname, "config.json"), "utf8"));
      res.writeHead(200, { "Content-Type": MIME[".html"] });
      res.end(buildHtml(config));
      return;
    }

    const safePath = resolve(rootDir, "." + urlPath);
    if (!safePath.startsWith(rootDir)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    const data = await readFile(safePath);
    res.writeHead(200, { "Content-Type": MIME[extname(safePath)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Preview server running at http://localhost:${port}`);
});
