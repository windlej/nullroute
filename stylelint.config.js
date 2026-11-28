// Style lint (STY-03a, STY-05). Gradients, blur shadows, text-shadow, filter,
// and backdrop-filter are banned in app CSS.
const LENGTH = String.raw`-?[\d.]+(?:px|rem|em)?`;
// A shadow whose third length (blur) is not zero.
const BLUR_SHADOW = new RegExp(`(?:^|,)\\s*(?:inset\\s+)?${LENGTH}\\s+${LENGTH}\\s+(?!0(?:px|rem|em)?(?:\\s|,|$))[\\d.]+`, 'i');

export default {
  rules: {
    'property-disallowed-list': [
      ['text-shadow', 'filter', 'backdrop-filter', '-webkit-backdrop-filter', '-webkit-filter'],
      { message: 'Flat style only: no text-shadow, filter, or backdrop-filter (STY-05).' },
    ],
    'declaration-property-value-disallowed-list': [
      {
        '/.*/': [/gradient\(/i],
        'box-shadow': [BLUR_SHADOW],
      },
      { message: 'Flat fills and zero-blur shadows only: no gradients, no blur (STY-05).' },
    ],
  },
};
