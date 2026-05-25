import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./store/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        command: {
          ink: "#05080b",
          panel: "#0b1218",
          line: "#22303a",
          glow: "#7dd3fc",
          amber: "#f6c177"
        }
      },
      boxShadow: {
        "tactical-glow": "0 0 0 1px rgba(125, 211, 252, 0.18), 0 18px 60px rgba(0, 0, 0, 0.35)"
      }
    }
  },
  plugins: []
};

export default config;
