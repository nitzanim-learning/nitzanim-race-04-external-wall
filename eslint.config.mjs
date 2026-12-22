const browser = Object.fromEntries([
  'window','document','navigator','localStorage','sessionStorage','URL','AbortController','fetch',
  'setTimeout','clearTimeout','setInterval','addEventListener','matchMedia','AudioContext','IntersectionObserver',
  'devicePixelRatio','performance','requestAnimationFrame','self','caches','Response','Request',
  'Event','AbortSignal','crypto','TextEncoder',
].map(name => [name, 'readonly']));
const testBrowser = {...browser, innerWidth: 'readonly', process: 'readonly'};
const rules = {'no-undef': 'error', 'no-unreachable': 'error', 'no-unused-vars': ['error', {caughtErrors: 'none', argsIgnorePattern: '^_'}], 'no-console': 'error'};
export default [
  {ignores: ['node_modules/**', 'dist/**', 'test-results/**', 'playwright-report/**']},
  {files: ['js/**/*.js','sw.js'], languageOptions: {globals: browser}, rules},
  {files: ['scripts/**/*.mjs','tests/**/*.mjs','playwright.config.mjs'], languageOptions: {globals: testBrowser}, rules},
];
