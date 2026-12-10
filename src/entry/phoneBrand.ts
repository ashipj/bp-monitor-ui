/** Battery-optimisation steps per phone brand (section 10.2; see docs/PHONE-SETUP.md). */

export interface BrandSteps {
  brand: string;
  steps: string[];
}

const GENERIC: string[] = [
  'Open Settings > Apps > BP Entry > Battery.',
  'Choose "Unrestricted" (or "Don\'t optimise").',
];

const BRANDS: { match: RegExp; brand: string; steps: string[] }[] = [
  {
    match: /xiaomi|redmi|poco/i,
    brand: 'Xiaomi / Redmi / POCO',
    steps: [
      'Open Settings > Apps > Manage apps > BP Entry.',
      'Turn on "Autostart".',
      'Tap "Battery saver" and choose "No restrictions".',
      'In Recent apps, pull BP Entry down to lock it.',
    ],
  },
  {
    match: /oppo|realme|oneplus/i,
    brand: 'Oppo / Realme / OnePlus',
    steps: [
      'Open Settings > Apps > App management > BP Entry.',
      'Tap "Battery usage" and turn on "Allow background activity" and "Allow auto launch".',
      'In Recent apps, tap the menu on BP Entry and choose "Lock".',
    ],
  },
  {
    match: /vivo|iqoo/i,
    brand: 'Vivo / iQOO',
    steps: [
      'Open Settings > Battery > Background power consumption management.',
      'Set BP Entry to "Allow background high power consumption".',
      'Open Settings > Apps > Autostart and turn on BP Entry.',
    ],
  },
  {
    match: /samsung/i,
    brand: 'Samsung',
    steps: [
      'Open Settings > Apps > BP Entry > Battery and choose "Unrestricted".',
      'Open Settings > Battery > Background usage limits and make sure BP Entry is not in "Sleeping apps" or "Deep sleeping apps".',
    ],
  },
];

export function stepsForBrand(manufacturer: string | undefined): BrandSteps {
  const m = manufacturer ?? '';
  const found = BRANDS.find((b) => b.match.test(m));
  return found ? { brand: found.brand, steps: found.steps } : { brand: m || 'Your phone', steps: GENERIC };
}
