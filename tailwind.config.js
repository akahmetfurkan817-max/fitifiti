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
          navy: "#0D47A1",
          navyLight: "#1565C0",
          navyDark: "#0A367A",
          orange: "#F57C00",
          orangeHover: "#E65100",
          green: "#16A34A",
          red: "#E53935",
          redBanner: "#C62828",
        },
      },
    },
  },
  plugins: [],
};
