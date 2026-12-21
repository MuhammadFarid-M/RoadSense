import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#0759A8", 50: "#E6F1FC", 100: "#CFE3F7", 200: "#9FC7EF", 500: "#0759A8", 600: "#064C90", 700: "#053E75" },
        navy: { DEFAULT: "#092C50", 800: "#0B3563", 900: "#071F39" },
        sev: { high: "#DC2626", medium: "#F59E0B", low: "#2563EB" },
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"] },
      boxShadow: { soft: "0 4px 24px -6px rgba(9,44,80,0.12)", card: "0 2px 12px -2px rgba(9,44,80,0.10)" },
      keyframes: {
        "fade-up": { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "none" } },
        pulseRing: { "0%": { boxShadow: "0 0 0 0 rgba(220,38,38,.5)" }, "100%": { boxShadow: "0 0 0 14px rgba(220,38,38,0)" } },
      },
      animation: { "fade-up": "fade-up .35s ease both", pulseRing: "pulseRing 1.6s infinite" },
    },
  },
  plugins: [],
} satisfies Config;
