// ESLint (README, Abschnitt 12): Expo-Standardregeln inklusive React-Hooks-Regeln. Prüfen mit `npm run lint`.
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'android/*', 'ios/*', 'coverage/*'] },
  // Konfigurationsdateien und Hilfsskripte laufen in Node.
  { files: ['*.config.js', 'scripts/**/*.js'], languageOptions: { globals: globals.node } },
]);
