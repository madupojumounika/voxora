import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        display: ['var(--font-jakarta)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      colors: {
        navy: {
          900: '#0F1E36',
          800: '#162A4A',
          700: '#1E3A63',
        },
        indigoStudio: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          600: '#3B5BDB',
          700: '#2F4BC4',
        },
        warmBg: '#F7F9FC',
      },
    },
  },
  plugins: [],
};

export default config;
