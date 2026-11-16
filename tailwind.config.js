/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Montserrat', 'Arial', 'sans-serif'], dash: ['Quicksand', 'Montserrat', 'sans-serif'] },
      // Values taken from the source theme stylesheet (SSS-child/style.css).
      colors: {
        brand: { DEFAULT: '#005E94', btn: '#0c5f92', pale: '#cde4f1', dot: '#b5c7d2', pink: '#f26e7d' },
        ink: '#484848',
      },
      // `nav` is where the single-row desktop menu fits; below it the overlay menu is used.
      screens: { nav: '1400px', wide: '1600px' },
    },
  },
  plugins: [],
}
