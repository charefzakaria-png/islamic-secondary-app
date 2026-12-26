/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        emeraldDeep: '#042F2E',
        emeraldIslamic: '#064E3B',
        emeraldSoft: '#047857',
        emeraldGlow: '#10B981',
        goldMetallic: '#D4AF37',
        goldLight: '#F3E5AB',
        ivory: '#FAF8F5',
        navyDeep: '#09192C',
        navySlate: '#0F2A4A',
      },
      fontFamily: {
        display: ['Tajawal', 'Cairo', 'sans-serif'],
        sans: ['IBM Plex Sans Arabic', 'Cairo', 'sans-serif'],
        quran: ['Amiri', 'serif'],
      },
      boxShadow: {
        glass: '0 10px 40px -10px rgba(4, 47, 46, 0.35)',
        gold: '0 0 24px rgba(212, 175, 55, 0.22)',
      },
    },
  },
  plugins: [],
};
