import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f2e7d3",
        paperDeep: "#e7d9bf",
        card: "#fbf4e6",
        ink: "#1b1a17",
        bloom: {
          100: "#fde3ee",
          200: "#f9c9df",
          300: "#f7a5c9",
          400: "#f170a8",
          500: "#ec4b9b",
          600: "#d63583",
          700: "#ae2a69",
        },
        forest: {
          100: "#e3ebdb",
          200: "#c8d9c3",
          300: "#a3bfa8",
          400: "#75997d",
          500: "#4d7c5c",
          600: "#3a6649",
          700: "#2f5d43",
          800: "#244734",
        },
        sand: "#d9c9a8",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "cursive"],
      },
      boxShadow: {
        sticker: "3px 3px 0 #1b1a17",
        lift: "0 2px 0 rgba(27,26,23,0.10), 0 22px 44px -26px rgba(27,26,23,0.55)",
      },
      borderRadius: {
        card: "26px",
      },
      keyframes: {
        "card-out-left": {
          "0%": { transform: "translateX(0) rotate(0deg)", opacity: "1" },
          "100%": { transform: "translateX(-120%) rotate(-14deg)", opacity: "0" },
        },
        "card-out-right": {
          "0%": { transform: "translateX(0) rotate(0deg)", opacity: "1" },
          "100%": { transform: "translateX(120%) rotate(14deg)", opacity: "0" },
        },
        "card-in": {
          "0%": { transform: "translateY(14px) scale(0.98)", opacity: "0" },
          "100%": { transform: "translateY(0) scale(1)", opacity: "1" },
        },
        "pop-in": {
          "0%": { transform: "scale(0.9)", opacity: "0" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
      },
      animation: {
        "card-out-left": "card-out-left 260ms ease-in forwards",
        "card-out-right": "card-out-right 260ms ease-in forwards",
        "card-in": "card-in 260ms ease-out",
        "pop-in": "pop-in 220ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
