import type { Config } from "tailwindcss";

// As cores vivem em src/app/globals.css (variáveis :root). Para trocar a identidade do CRM,
// edite só lá: o Tailwind apenas aponta para essas variáveis.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        papel: "var(--papel)",
        superficie: "var(--superficie)",
        tinta: "var(--tinta)",
        suave: "var(--tinta-suave)",
        escarlate: "var(--escarlate)",
        azul: "var(--azul)",
        verde: "var(--verde)",
      },
      fontFamily: { sans: ["var(--font-archivo)", "system-ui", "sans-serif"] },
      boxShadow: {
        // Sombra dura deslocada, como a tinta fora de registro na serigrafia.
        tinta: "4px 4px 0 0 var(--tinta)",
        escarlate: "4px 4px 0 0 var(--escarlate)",
        azul: "4px 4px 0 0 var(--azul)",
      },
    },
  },
  plugins: [],
};

export default config;
