/** Tailwind config. Rebuild CSS after editing classes: npm run css */
module.exports = {
  darkMode: 'class',
  content: ['./*.html', './assets/js/**/*.js'],
  safelist: ['grid-cols-3', 'grid-cols-4', 'grid-cols-5', 'sm:grid-cols-3', 'sm:grid-cols-4', 'sm:grid-cols-5', 'chip-orange', 'chip-green', 'chip-slate', 'chip-violet', 'chip-amber', 'chip-rose'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif']
      },
      colors: {
        cream: '#FFF9F2',
        ink: '#0B0B14'
      },
      boxShadow: {
        glow: '0 10px 40px -10px rgba(249, 115, 22, 0.55)',
        soft: '0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px -12px rgba(15, 23, 42, 0.12)'
      },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        fadeUp: { '0%': { opacity: 0, transform: 'translateY(12px)' }, '100%': { opacity: 1, transform: 'translateY(0)' } },
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
        blob: {
          '0%,100%': { transform: 'translate(0,0) scale(1)' },
          '33%': { transform: 'translate(30px,-40px) scale(1.08)' },
          '66%': { transform: 'translate(-20px,20px) scale(0.95)' }
        }
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        'fade-up': 'fadeUp .5s ease-out both',
        shimmer: 'shimmer 1.4s linear infinite',
        blob: 'blob 14s ease-in-out infinite'
      }
    }
  },
  plugins: []
};
