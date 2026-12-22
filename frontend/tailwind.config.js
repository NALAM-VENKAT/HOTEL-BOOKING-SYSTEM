/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // deep jade - primary brand color (travel/hospitality, not the default orange)
        jade: {
          50: '#eef5f2',
          100: '#d3e6df',
          400: '#2f7d68',
          500: '#1f6f5c',
          600: '#175347',
          700: '#123f37',
          900: '#0c2b25',
        },
        // marigold - single warm accent, used sparingly (ratings, CTAs, signature stub)
        marigold: {
          400: '#e0b23d',
          500: '#d4a017',
          600: '#b3860f',
        },
        paper: '#faf7f2',
        ink: '#16231f',
      },
      fontFamily: {
        display: ['"Fraunces"', 'serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
