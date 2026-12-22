// Builds the game into dist/, ready for any static host. Paths are relative, so it works from a sub-folder such as GitHub Pages.
//   npm run build            dist/
//   npm run build:single     dist-single/index.html, one file with everything inside
import fs from 'node:fs';
import esbuild from 'esbuild';
const single = process.argv.includes('--single'), out = single ? 'dist-single' : 'dist';
const r = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, format: 'esm', target: 'es2022', minify: true, legalComments: 'eof', write: false, charset: 'utf8' });
const js = r.outputFiles[0].text; let html = fs.readFileSync('src/index.html', 'utf8');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
if (single) {
  html = html.replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync('public/' + f).toString('base64')})`)
    .replace(/<link rel="icon"[^>]*>\n/, '').replace('<script type="module" src="game.js"></script>', () => `<script type="module">${js.replace(/<\/script/g, '<\\/script')}</script>`);
} else { fs.cpSync('public', out, { recursive: true }); fs.writeFileSync(`${out}/game.js`, js); }
fs.writeFileSync(`${out}/index.html`, html); console.log(`${out}/ built, game code ${(js.length / 1024).toFixed(0)} KB`);
