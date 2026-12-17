
/** @type {import('tailwindcss').Config} **/
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#1E3A5F',
        'primary-light': '#2B5A8F',
        secondary: '#E74C3C',
        accent: '#27AE60',
        dark: '#0F172A',
        'dark-card': '#1E293B',
        'dark-surface': '#334155',
        light: '#F8FAFC',
        'light-muted': '#94A3B8',
        gold: '#F59E0B',
        // Premium neon palet (spec)
        glass: 'rgba(255,255,255,0.05)',
        'neon-purple': '#7b2ff7',
        'neon-pink':   '#f107a3',
        'neon-blue':   '#00c6ff',
      },
      backdropBlur: {
        xs: '2px',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
