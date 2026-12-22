import type { Config } from 'tailwindcss';

// Colour tokens live in src/app/globals.css as RGB channels so light and dark
// switch in one place and Tailwind's opacity modifiers keep working.
const token = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;

const config: Config = {
  // Hover styles only on devices that really hover (mouse, trackpad), so a tap
  // on a phone never leaves a control stuck in its hover colour.
  future: { hoverOnlyWhenSupported: true },
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        sign: {
          DEFAULT: token('sign'),
          hover: token('sign-hover'),
          press: token('sign-press'),
          ink: token('sign-ink'),
          'ink-2': token('sign-ink-2'),
        },
        ink: {
          DEFAULT: token('ink'),
          2: token('ink-2'),
          3: token('ink-3'),
        },
        ground: token('ground'),
        panel: {
          DEFAULT: token('panel'),
          2: token('panel-2'),
          3: token('panel-3'),
        },
        rule: {
          DEFAULT: token('rule'),
          strong: token('rule-strong'),
        },
        control: token('control'),
        frame: {
          DEFAULT: token('frame'),
          ink: token('frame-ink'),
          'ink-2': token('frame-ink-2'),
          rule: token('frame-rule'),
        },
        focus: token('focus'),
        danger: { DEFAULT: token('danger'), bg: token('danger-bg') },
        ok: { DEFAULT: token('ok'), bg: token('ok-bg') },
        warn: { DEFAULT: token('warn'), bg: token('warn-bg') },
      },
      fontFamily: {
        sans: [
          'var(--font-signika)',
          'Hiragino Sans',
          'Hiragino Kaku Gothic ProN',
          'Noto Sans JP',
          'Yu Gothic UI',
          'Yu Gothic',
          'Meiryo',
          'system-ui',
          'sans-serif',
        ],
      },
      fontSize: {
        // Step numbers, prices and the 404: the "gate number" scale.
        monument: ['3.5rem', { lineHeight: '1', letterSpacing: '-0.02em' }],
        'monument-lg': ['5rem', { lineHeight: '1', letterSpacing: '-0.03em' }],
      },
      borderRadius: {
        control: '4px',
        panel: '6px',
      },
      // The One Step Rule (DESIGN.md): every hover, focus and press change uses
      // the same 150ms ease-out, so all the parts that change move together.
      transitionDuration: {
        DEFAULT: '150ms',
      },
      transitionTimingFunction: {
        DEFAULT: 'cubic-bezier(0.2, 0, 0, 1)',
        out: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        flip: {
          '0%': { transform: 'rotateX(90deg)', opacity: '0.4' },
          '100%': { transform: 'rotateX(0deg)', opacity: '1' },
        },
        'band-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        flip: 'flip 220ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'band-in': 'band-in 200ms cubic-bezier(0.16, 1, 0.3, 1) both',
      },
    },
  },
  plugins: [],
};
export default config;
