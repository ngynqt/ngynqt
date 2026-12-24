export const PALETTES = {
  light: {
    name: "light",
    bg: "#F2F9FD",
    surface: "#E6F4FC",
    border: "#CBE5F6",
    text: "#0B2233",
    secondary: "#4E718A",
    squares: ["#E1F0FA", "#BAE0F7", "#7CC6F2", "#38BDF8", "#0284C7"],
    // 7 shades from subtle to deepest for light-mode face pixels
    faceShades: [
      "#D0EBFA",
      "#BAE0F7",
      "#9AD3F5",
      "#7CC6F2",
      "#38BDF8",
      "#0EA5E9",
      "#0284C7",
    ],
    accent: "#0EA5E9",
    accentSoft: "#BAE0F7",
  },
  dark: {
    name: "dark",
    bg: "#08131B",
    surface: "#0E1E2B",
    border: "#1B3548",
    text: "#F0F8FE",
    secondary: "#88A9C2",
    squares: ["#112433", "#124163", "#0D659E", "#0EA5E9", "#7DD3FC"],
    // 7 shades flipped for dark mode so bright highlights read as a face
    faceShades: [
      "#0E314A",
      "#124163",
      "#105482",
      "#0D659E",
      "#0EA5E9",
      "#38BDF8",
      "#7DD3FC",
    ],
    accent: "#38BDF8",
    accentSoft: "#124163",
  },
};

export function escXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
