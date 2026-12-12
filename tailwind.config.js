/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070c18',
          900: '#0f172a',
          800: '#1e293b',
          700: '#334155'
        },
        tealaccent: {
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
};
