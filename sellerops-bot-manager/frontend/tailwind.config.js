/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "rgb(var(--color-ink) / <alpha-value>)",
        panel: "rgb(var(--color-panel) / <alpha-value>)",
        panelSoft: "rgb(var(--color-panel-soft) / <alpha-value>)",
        line: "rgb(var(--color-line) / <alpha-value>)",
        text: "rgb(var(--color-text) / <alpha-value>)",
        muted: "rgb(var(--color-muted) / <alpha-value>)",
        blue: "rgb(var(--color-blue) / <alpha-value>)",
        blueSoft: "rgb(var(--color-blue-soft) / <alpha-value>)",
        green: "rgb(var(--color-green) / <alpha-value>)",
        amber: "rgb(var(--color-amber) / <alpha-value>)",
        red: "rgb(var(--color-red) / <alpha-value>)",
        cyan: "rgb(var(--color-cyan) / <alpha-value>)"
      },
      boxShadow: {
        soft: "var(--shadow-soft)"
      }
    }
  },
  plugins: []
};
