import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          sky: '#0EA5E9',
          teal: '#14B8A6',
          surface: '#F8FAFC',
        },
      },
    },
  },
  plugins: [],
};

export default config;
