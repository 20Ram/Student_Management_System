/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Navy scale used for the sidebar and headings.
        navy: {
          50: '#eef1f8',
          100: '#d9dfef',
          200: '#b3bfdf',
          300: '#8497c6',
          400: '#566fab',
          500: '#3a5290',
          600: '#2c4073',
          700: '#223260',
          800: '#18244a',
          900: '#111b3a',
          950: '#0a1228',
        },
      },
      fontFamily: {
        sans: ['"Source Sans 3"', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        serif: ['"Source Serif 4"', 'ui-serif', 'Georgia', 'Cambria', 'serif'],
      },
    },
  },
  plugins: [],
};
