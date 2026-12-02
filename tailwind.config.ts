import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cmm: {
          bg: "#0A0A0A",
          card: "#141414",
          border: "#2A2A2A",
          red: "#C8102E",
          "red-hover": "#E01B3A",
          text: "#F5F5F5",
          muted: "#A3A3A3",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        sans: ["var(--font-sans)", "sans-serif"],
      },
      boxShadow: {
        "red-glow": "0 0 20px rgba(200, 16, 46, 0.35)",
      },
    },
  },
  plugins: [],
};

export default config;
