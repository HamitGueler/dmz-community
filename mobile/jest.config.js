/**
 * Unit-Tests (README, Abschnitt 12). Coverage misst die Fachlogik (src/domain) und die Datenschicht zum Server
 * (HttpApi, DemoApi); die Untergrenzen verhindern, dass neue Logik ohne Tests hinzukommt.
 * `npm test -- --coverage` schreibt zusätzlich coverage/coverage-summary.json für den CI-Bericht.
 */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.test.ts?(x)'],
  collectCoverageFrom: ['src/domain/**/*.ts', 'src/data/httpApi.ts', 'src/data/demoApi.ts', '!**/__tests__/**'],
  coverageReporters: ['text-summary', 'json-summary'],
  coverageThreshold: { global: { statements: 80, branches: 75, functions: 80, lines: 85 } },
};
