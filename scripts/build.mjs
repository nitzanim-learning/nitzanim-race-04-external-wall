import {cp, mkdir, readFile, writeFile} from 'node:fs/promises';
import {optimize} from 'svgo';

await mkdir('dist', {recursive: true});
for (const path of ['css', 'data', 'js', 'vendor', 'sw.js', 'target.html', 'timeline.html', 'signal.html', 'studio-pairing.html']) await cp(path, `dist/${path}`, {recursive: true});
const html = await readFile('index.html', 'utf8');
const built = html.replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/g, svg => optimize(svg, {multipass: true}).data);
await writeFile('dist/index.html', built);
if (process.argv.includes('--preview')) {
  const path = 'dist/data/config.json';
  const config = JSON.parse(await readFile(path, 'utf8'));
  config.provider = 'local';
  for (const key of ['apiUrl', 'publishableKey', 'adminUrl']) delete config[key];
  await writeFile(path, `${JSON.stringify(config, null, 2)}\n`);
}
