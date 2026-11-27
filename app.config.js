/**
 * Expo config.
 *
 * GitHub Pages serves this project from a subpath (`/EnglishConversation`), so
 * the web build needs an explicit base path. Other hosts (Netlify, Vercel,
 * local dev) keep serving from the root.
 */
module.exports = ({ config }) => {
  const isGitHubPages = process.env.GITHUB_PAGES === '1';

  return {
    ...config,
    ...(isGitHubPages
      ? {
          experiments: {
            ...config.experiments,
            baseUrl: '/EnglishConversation',
          },
        }
      : {}),
  };
};
