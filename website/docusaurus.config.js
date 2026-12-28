// @ts-check

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'NZ Mountains',
  tagline: 'Map, routes, forecasts and climb planning',
  favicon: 'img/favicon.svg', // copied from ../public/favicon.svg by the npm scripts
  url: 'http://localhost',
  baseUrl: '/docs/',
  trailingSlash: true,
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  i18n: { defaultLocale: 'en', locales: ['en'] },
  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: { routeBasePath: '/', sidebarPath: './sidebars.js' },
        blog: false,
        theme: { customCss: './src/css/custom.css' },
      }),
    ],
  ],
  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      colorMode: { respectPrefersColorScheme: true },
      navbar: {
        title: 'NZ Mountains',
        logo: { alt: '', src: 'img/favicon.svg' },
        // A plain link, because Docusaurus would prefix its own base path to the app's address.
        items: [{ type: 'html', position: 'right', value: '<a class="navbar__link" href="/">Open the map</a>' }],
      },
    }),
};

export default config;
