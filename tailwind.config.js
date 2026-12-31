/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      // Values live in src/index.css, one set per theme.
      colors: {
        bg: "var(--bg)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        rule: "var(--rule)",
        field: "var(--field)",
        accent: "var(--accent)",
        slow: "var(--slow)",
        "slow-text": "var(--slow-text)",
      },
      fontFamily: {
        sans: ["Barlow", "Avenir Next", "system-ui", "sans-serif"],
        display: [
          "Barlow Condensed",
          "Avenir Next Condensed",
          "Arial Narrow",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
