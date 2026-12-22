/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#f0f9f4',
          100: '#dcf2e6',
          200: '#bce5cf',
          300: '#8ed2af',
          400: '#58b688',
          500: '#339968',
          600: '#227a51',
          700: '#1b6142',
          800: '#164d35',
          900: '#13402c',
          950: '#0a2419',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
