import type { Config } from "tailwindcss";

function cmm(token: string) {
  return `rgb(var(--cmm-${token}) / <alpha-value>)`;
}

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
          bg: cmm("bg"),
          card: cmm("card"),
          border: cmm("border"),
          // Texto/ícones: contraste ≥4.5:1 no tema ativo. Botões: red-solid + branco.
          red: cmm("red"),
          "red-solid": cmm("red-solid"),
          "red-hover": cmm("red-hover"),
          text: cmm("text"),
          muted: cmm("muted"),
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
