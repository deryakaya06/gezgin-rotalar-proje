import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = fileURLToPath(new URL('../', import.meta.url));
const app = path.join(root, 'apps/mobile');
const dir = path.join(app, 'portable-build');
if (!process.argv.includes('--reuse')) {
  execFileSync(
    process.execPath,
    [
      path.join(root, 'node_modules/expo/bin/cli'),
      'export',
      '--platform',
      'web',
      '--output-dir',
      'portable-build',
    ],
    { cwd: app, env: { ...process.env, EXPO_NO_BUNDLE_SPLITTING: '1', CI: '1' }, stdio: 'inherit' },
  );
}
const read = (p) => fs.readFileSync(path.join(dir, p), 'utf8');
const uri = (p, mime) =>
  'data:' + mime + ';base64,' + fs.readFileSync(path.join(dir, p)).toString('base64');
let html = read('index.html');
const scripts = [...html.matchAll(/<script [^>]*src="([^"]+)"[^>]*><\/script>/g)];
if (scripts.length !== 1) throw Error('Beklenen tek Expo paketi bulunamadı.');
let js = read(scripts[0][1]);
// Keep routes in the fragment so file:// and project Pages URLs share one document.
function patch(pattern, replacement) {
  const result = js.replace(pattern, replacement);
  if (js === result) throw Error('Expo Router çıktısı değişti: ' + pattern);
  js = result;
}
patch(/window\.location\.href/g, 'window.gezginRoute().href');
patch(/(\{pathname:\w+,search:\w+,hash:\w+\}=)window\.location;/g, '$1window.gezginRoute();');
patch(/window\.history\.(pushState|replaceState)\(/g, 'window.gezginHistory.$1(');
patch("window.location.replace('/')", 'window.gezginRestart()');
const types = {
  '.ttf': 'font/ttf',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};
js = js.replace(/"\/assets\/[^"]+?\.(?:png|jpg|ttf|webp|gif)"/g, (s) => {
  const p = JSON.parse(s);
  return JSON.stringify(uri(p, types[path.extname(p)]));
});
const style = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)]
  .map((m) => read(m[1]))
  .join('\n');
const init = `
window.gezginRoute=()=>new URL(location.hash.startsWith('#/')?location.hash.slice(1):'/', 'https://gezgin.invalid/');
window.gezginHistory={};
for(const name of ['pushState','replaceState']){
 window.gezginHistory[name]=(state,title,url)=>history[name](state,title,'#'+(url||'/'));
}
window.gezginRestart=()=>{history.replaceState(null,'',location.href.split('#')[0]);location.reload()};
if(location.protocol==='https:' || location.protocol==='http:'){
 const link=document.createElement('link'); link.rel='manifest';link.href='./manifest.webmanifest';document.head.append(link);
}
`;
html = html.replace(/"\/assets\/[^"]+?\.ttf"/g, (s) => JSON.stringify(uri(JSON.parse(s), 'font/ttf')));
html = html
  .replace(/<link [^>]*>/g, '')
  .replace('lang="en"', 'lang="tr"')
  .replace(
    '</head>',
    () =>
      '<title>Gezgin Rotalar</title><meta name="theme-color" content="#102D91"><link rel="icon" href="' +
      uri('favicon.ico', 'image/x-icon') +
      '"><link rel="apple-touch-icon" href="' +
      uri('../../../web-icons/icon-180.png', 'image/png') +
      '"><style>' +
      style +
      '</style></head>',
  )
  .replace(scripts[0][0], '')
  .replace(
    '</body>',
    () => '<script>' + init + '\n' + js.replace(/<\/script/gi, '<\\/script') + '\n</script></body>',
  );
fs.writeFileSync(path.join(root, 'index.html'), html);
console.log('index.html', Buffer.byteLength(html));
