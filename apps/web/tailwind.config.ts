import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#07172a',
          900: '#0b2545',
          800: '#13315c',
          700: '#1d4479',
        },
        ocean: {
          600: '#0369a1',
          500: '#0284c7',
          400: '#38bdf8',
          100: '#e0f2fe',
          50: '#f0f9ff',
        },
        teal: {
          600: '#0d9488',
          500: '#14b8a6',
          100: '#ccfbf1',
          50: '#f0fdfa',
        },
        coastal: {
          bg: '#f8fafc',
          surface: '#ffffff',
          border: '#e2e8f0',
          muted: '#64748b',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};

export default config;

