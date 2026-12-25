#!/usr/bin/env node
/**
 * Bundles src/web/main.ts (same algorithms + translations as the app) into a
 * single offline HTML file: web-demo/index.html
 *
 *   node scripts/build-web.js
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const outHtml = path.join(root, 'web-demo', 'index.html');
const tmpJs = path.join(root, 'web-demo', '.bundle.js');

fs.mkdirSync(path.dirname(outHtml), { recursive: true });

execFileSync(
  path.join(root, 'node_modules', '.bin', 'esbuild'),
  [
    path.join('src', 'web', 'main.ts'),
    '--bundle',
    '--format=iife',
    '--target=es2019',
    '--minify',
    `--outfile=${tmpJs}`,
  ],
  { cwd: root, stdio: 'inherit' }
);

const js = fs.readFileSync(tmpJs, 'utf8');
const html = `<!DOCTYPE html>
<html lang="tk">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover" />
<title>Kriptografiya</title>
<style>
  html,body{margin:0;padding:0;-webkit-tap-highlight-color:transparent}
  button{font-family:inherit;cursor:pointer}
  input,textarea{outline:none}
</style>
</head>
<body>
<div id="root"></div>
<script>${js}</script>
</body>
</html>`;

fs.writeFileSync(outHtml, html);
fs.unlinkSync(tmpJs);
console.log(`web-demo/index.html yazıldı (${(html.length / 1024).toFixed(1)} KB)`);
