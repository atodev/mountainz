import { defineConfig, type Plugin } from 'vite';

/** The dev server does not serve index.html for folders in public/, which the built docs rely on. */
const serveDocs: Plugin = {
  name: 'serve-docs',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const [path, query] = (req.url ?? '').split('?');
      if (/^\/docs(\/|$)/.test(path) && !/\.\w+$/.test(path)) {
        req.url = `${path.replace(/\/?$/, '/')}index.html${query ? `?${query}` : ''}`;
      }
      next();
    });
  },
};

export default defineConfig({ plugins: [serveDocs] });
