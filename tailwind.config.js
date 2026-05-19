/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        trace: {
          50: '#E6F7F3',
          100: '#B3E8D9',
          200: '#80D9BF',
          300: '#4DCAA5',
          400: '#26BB8B',
          500: '#0D7C66',
          600: '#0A6352',
          700: '#074A3D',
          800: '#053229',
          900: '#021914',
        },
        amber: {
          50: '#FFF8E6',
          100: '#FEECB3',
          200: '#FDE080',
          300: '#FDD44D',
          400: '#FCC826',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
          800: '#92400E',
          900: '#78350F',
        },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Noto Sans', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
