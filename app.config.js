// Extends app.json. For the single-file web demo (scripts/build-web-demo.mjs) every route is
// bundled into one script, so the page needs no other files.
module.exports = ({ config }) => {
  if (!process.env.AVANTA_SINGLE_FILE) return config;
  return {
    ...config,
    plugins: config.plugins.map((p) => (p === 'expo-router' ? ['expo-router', { asyncRoutes: false }] : p)),
  };
};
