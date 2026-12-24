import * as simpleIcons from "simple-icons";

const ALIASES = {
  "typescript": "siTypescript",
  "javascript": "siJavascript",
  "python": "siPython",
  "node.js": "siNodedotjs",
  "nodejs": "siNodedotjs",
  "astro": "siAstro",
  "react": "siReact",
  "next.js": "siNextdotjs",
  "nextjs": "siNextdotjs",
  "tailwind css": "siTailwindcss",
  "tailwindcss": "siTailwindcss",
  "html5": "siHtml5",
  "html": "siHtml5",
  "css3": "siCss",
  "css": "siCss",
  "pytorch": "siPytorch",
  "numpy": "siNumpy",
  "pandas": "siPandas",
  "kafka": "siApachekafka",
  "apache kafka": "siApachekafka",
  "mysql": "siMysql",
  "sqlite": "siSqlite",
  "postgresql": "siPostgresql",
  "postgres": "siPostgresql",
  "docker": "siDocker",
  "git": "siGit",
  "github": "siGithub",
  "github actions": "siGithubactions",
  "linux": "siLinux",
  "vite": "siVite",
  "instagram": "siInstagram",
  "linkedin": "siLinkedin",
  "rust": "siRust",
  "go": "siGo",
  "vue": "siVuedotjs",
  "svelte": "siSvelte",
  "prisma": "siPrisma",
  "graphql": "siGraphql",
  "redis": "siRedis",
  "mongodb": "siMongodb",
  "figma": "siFigma",
};

const FALLBACK_LINE_ICONS = {
  mail: `<rect x="2" y="4" width="20" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2 6l10 7 10-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  sql: `<ellipse cx="12" cy="5" rx="8" ry="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" fill="none" stroke="currentColor" stroke-width="2"/>`,
  nosql: `<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 9h8M8 12h5M8 15h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  linkedin: `<rect x="2" y="2" width="20" height="20" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 10v7M7 7v.01M11 17v-4a2 2 0 0 1 4 0v4M11 10v7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  default: `<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 9l6 6M15 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
};

export function getIconMarkup(name, color, size = 24, x = 0, y = 0) {
  const key = String(name || "").trim().toLowerCase();
  const siKey = ALIASES[key];
  const icon = siKey ? simpleIcons[siKey] : null;

  if (icon?.path) {
    const scale = (size / 24).toFixed(4);
    return `<g transform="translate(${x}, ${y}) scale(${scale})"><path d="${icon.path}" fill="${color}"/></g>`;
  }

  const lineBody = FALLBACK_LINE_ICONS[key] || FALLBACK_LINE_ICONS.default;
  const scale = (size / 24).toFixed(4);
  return `<g transform="translate(${x}, ${y}) scale(${scale})" style="color:${color}">${lineBody}</g>`;
}
