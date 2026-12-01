import type { Config } from "tailwindcss";

/**
 * Design tokens for the "Registry" admin portal.
 *
 * Palette:
 *   register (#1D3557) — deep navy, the ledger/registry primary
 *   allow    (#2F9E68) — present / fee paid
 *   deny     (#C1443A) — denied entry / fee overdue
 *   alert    (#C65D2E) — tailgate suspected (distinct from deny — advisory, not a hard block)
 *   pending  (#B08900) — fee pending
 *
 * Type: Newsreader (serif, display) for headers — evokes a physical
 * registry book — paired with IBM Plex Sans for UI text and IBM Plex Mono
 * for tabular data (roll numbers, timestamps, fee amounts) so the numeric
 * columns actually read as tabulated records.
 */
const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#10141C",
        "ink-muted": "#5B6472",
        surface: "#FFFFFF",
        bg: "#F5F6F8",
        border: "#E2E5EA",
        register: "#1D3557",
        "register-light": "#2C4A73",
        allow: "#2F9E68",
        deny: "#C1443A",
        alert: "#C65D2E",
        pending: "#B08900",
      },
      fontFamily: {
        display: ["var(--font-newsreader)", "serif"],
        sans: ["var(--font-plex-sans)", "sans-serif"],
        mono: ["var(--font-plex-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
