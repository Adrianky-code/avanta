// Extends app.json. For the single-file web demo (scripts/build-web-demo.mjs) every route is
// bundled into one script, so the page needs no other files.
// AVANTA_BASE_URL serves the web build from a sub-folder, e.g. /avanta on GitHub Pages.
module.exports = ({ config }) => {
  const baseUrl = process.env.AVANTA_BASE_URL;
  if (baseUrl) config = { ...config, experiments: { ...config.experiments, baseUrl } };
  if (!process.env.AVANTA_SINGLE_FILE) return config;
  return {
    ...config,
    plugins: config.plugins.map((p) => (p === 'expo-router' ? ['expo-router', { asyncRoutes: false }] : p)),
  };
};
