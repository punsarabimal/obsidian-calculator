/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./www/**/*.html', './www/**/*.js'],
  theme: {
    extend: {
      colors: {
        'obsidian-black': 'rgb(var(--color-obsidian-black) / <alpha-value>)',
        'display-border': 'rgb(var(--color-display-border) / <alpha-value>)',
        'number-surface': 'rgb(var(--color-number-surface) / <alpha-value>)',
        'number-border': 'rgb(var(--color-number-border) / <alpha-value>)',
        'function-surface': 'rgb(var(--color-function-surface) / <alpha-value>)',
        'amber-orange': 'rgb(var(--color-amber-orange) / <alpha-value>)',
        'pure-white': '#FFFFFF',
        'primary-text': '#FAFAFA',
        'muted-text': '#A1A1AA',
        'dark-background': 'rgb(var(--color-obsidian-black) / <alpha-value>)',
        'dark-on-background': '#FAFAFA',
        'dark-surface': 'rgb(var(--color-number-surface) / <alpha-value>)',
        'dark-on-surface': '#FAFAFA',
        'dark-surface-variant': 'rgb(var(--color-function-surface) / <alpha-value>)',
        'dark-on-surface-variant': '#FAFAFA',
        'dark-outline': 'rgb(var(--color-number-border) / <alpha-value>)',
        'dark-outline-variant': 'rgb(var(--color-display-border) / <alpha-value>)',
      },
      borderRadius: {
        sm: '8px',
        DEFAULT: '12px',
        md: '16px',
        squircle: '24px',
        full: '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-grid': '12px',
        'gutter-md': '16px',
        'page-margin': '20px',
        'gutter-lg': '24px',
      },
      fontFamily: {
        display: ['"Inter"', 'sans-serif'],
        label: ['"Inter"', 'sans-serif'],
        expression: ['"Inter"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['56px', { lineHeight: '64px', letterSpacing: '-1.5px', fontWeight: '700' }],
        'keypad-label': ['24px', { lineHeight: '28px', letterSpacing: '-0.25px', fontWeight: '500' }],
        'expression-md': ['20px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '500' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.25px', fontWeight: '500' }],
      },
      transitionDuration: {
        'key-press': '100ms',
        'mode-switch': '200ms',
      },
      transitionDelay: {
        'key-press': '0ms',
        'mode-switch': '0ms',
      },
      transitionTimingFunction: {
        'key-press': 'ease-out',
        'mode-switch': 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/container-queries'),
  ],
};
