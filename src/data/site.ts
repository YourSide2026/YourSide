// Business details used across the site.
// Anything set to null is hidden on the site until you fill it in.
export const site = {
  name: 'YourSide',
  url: 'https://yourside.co.nz',
  tagline: 'Mortgage advice in your corner.',
  description:
    'YourSide is a Wellington-based mortgage adviser helping Kiwis right across New Zealand. We compare lenders and work alongside you to find home, investment and business lending that fits.',
  location: 'Wellington, New Zealand',
  // Google Tag Manager container. Google Analytics and other marketing tags are set up inside
  // GTM (tagmanager.google.com), not in the site code. Only loads on the live site.
  gtmId: 'GTM-TSFPGTBS' as string | null,
  // Newsletter sign-up forms (guides pages, and the tick box on "Email me my results").
  // Paused until there's a mailing tool connected and a newsletter going out. Set to true to
  // bring them all back, including their newsletter_signup tracking.
  newsletter: false,
  areaServed: 'New Zealand', // where we advise clients (used in the details Google reads)
  phone: null as string | null, // e.g. '04 123 4567'
  email: null as string | null, // e.g. 'hello@yourside.co.nz' (also adds the email icon in the footer)
  fspNumber: null as string | null, // Financial Service Providers Register number
  // Social profiles. Paste the full link (e.g. 'https://www.facebook.com/yoursidenz') and the
  // icon appears in the footer automatically. Leave as null to hide it.
  social: {
    facebook: null as string | null,
    instagram: null as string | null,
    linkedin: null as string | null,
  },
  // Festive overlay on the homepage header (pōhutukawa sprig and drifting blossoms).
  // Set enabled to false to switch it off. It also hides itself after the 'until' date.
  festive: {
    enabled: true,
    note: 'Meri Kirihimete from the YourSide team' as string | null, // small line at the top, or null to hide
    until: '2027-01-10' as string | null, // YYYY-MM-DD, or null for no end date
  },
};

export const nav = [
  { label: 'Home loans', href: '/#services' },
  { label: 'Calculators', href: '/calculators/' },
  { label: 'Interest rates', href: '/interest-rates/' },
  { label: 'Our team', href: '/team/' },
  { label: 'Guides', href: '/guides/' },
];
