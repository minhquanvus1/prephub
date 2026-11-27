/** @type {import('tailwindcss').Config} */
// Colors come from CSS variables (src/index.css) so light and dark mode share one set of class names.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      colors: {
        ink: { DEFAULT: v('ink'), soft: v('ink-soft'), faint: v('ink-faint') },
        paper: { DEFAULT: v('paper'), deep: v('paper-deep') },
        card: v('card'),
        accent: { DEFAULT: v('accent'), dark: v('accent-dark') },
        ok: v('ok'),
        warn: v('warn'),
      },
      ringOffsetColor: { DEFAULT: v('paper') },
    },
  },
  plugins: [],
};
