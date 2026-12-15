/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: "#1B3B2B",
          navyLight: "#26533D",
          navyDark: "#11261C",
          orange: "#D97706",
          orangeHover: "#B45309",
          green: "#16A34A",
          red: "#E53935",
          redBanner: "#C62828",
        },
      },
    },
  },
  plugins: [],
};
