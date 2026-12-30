// Ergänzt app.json: Liegt eine Adhan-Aufnahme in assets/sounds/adhan.mp3, wird sie als Benachrichtigungston eingebunden
// und die App bietet die Option „Adhan“ an. Ohne Datei fehlt die Option (README, Abschnitt 9).
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const adhan = path.join(__dirname, 'assets', 'sounds', 'adhan.mp3');
  const hasAdhan = fs.existsSync(adhan);
  // Unterordner der Web-Vorschau, z. B. /dmz-community auf GitHub Pages (README, Abschnitt 11); leer = Wurzel.
  const baseUrl = (process.env.WEB_BASE_URL ?? '').trim();
  return {
    ...config,
    ...(baseUrl ? { experiments: { ...(config.experiments ?? {}), baseUrl } } : {}),
    plugins: [
      ...(config.plugins ?? []),
      ['expo-location', { locationWhenInUsePermission: 'DMZ nutzt deinen ungefähren Standort, um die Gebetszeiten zu berechnen. Er bleibt auf dem Handy.', isAndroidBackgroundLocationEnabled: false }],
      ...(hasAdhan ? [['expo-notifications', { sounds: ['./assets/sounds/adhan.mp3'] }]] : []),
    ],
    extra: { ...(config.extra ?? {}), hasAdhan },
  };
};
