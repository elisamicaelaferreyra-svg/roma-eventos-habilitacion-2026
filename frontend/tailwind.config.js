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
          50: '#f0f6fc',
          100: '#dceaf7',
          500: '#173B5E', // Azul petróleo institucional
          600: '#122f4b',
          700: '#0d2338',
        }
      }
    },
  },
  plugins: [],
}
