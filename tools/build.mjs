// Bundles the game into one self-contained file, dist/brickmania.html, which
// opens straight from disk or can be hosted anywhere.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const js = await build({ entryPoints: [at('js/main.js')], bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false });
let css = await readFile(at('css/style.css'), 'utf8');
for (const font of ['bowlby-one', 'outfit']) {
  css = css.replace(`../fonts/${font}.woff2`, `data:font/woff2;base64,${(await readFile(at(`fonts/${font}.woff2`))).toString('base64')}`);
}
const html = (await readFile(at('index.html'), 'utf8'))
  .replace('<link rel="stylesheet" href="css/style.css">', () => `<style>\n${css}</style>`)
  .replace('<script type="module" src="js/main.js"></script>', () => `<script>\n${js.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
await mkdir(at('dist'), { recursive: true });
await writeFile(at('dist/brickmania.html'), html);
console.log(`dist/brickmania.html, ${Math.round(html.length / 1024)} KB`);
