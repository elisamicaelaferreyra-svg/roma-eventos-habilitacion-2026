/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f7ff',
          100: '#e0effe',
          500: '#1F4E79', // UTN Navy
          600: '#183e61',
          700: '#122f49',
        }
      }
    },
  },
  plugins: [],
}
