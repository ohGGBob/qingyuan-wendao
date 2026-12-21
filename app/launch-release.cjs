'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const root = path.join(__dirname, 'dist');
const host = 'localhost';
const entry = process.argv.includes('--portrait') ? 'portrait-studio.html' : 'index.html';
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.glb':'model/gltf-binary' };

if (!fs.existsSync(path.join(root, entry))) {
  console.error('Page build not found: dist/' + entry);
  process.exit(1);
}
const digest = createHash('sha256');
for (const file of ['index.html','portrait-studio.html']) {
  const page = path.join(root, file);
  if (fs.existsSync(page)) digest.update(file).update(fs.readFileSync(page));
}
const tag = 'qingyuan-launcher-v2:'+digest.digest('hex');
const server = http.createServer((req, res) => {
  // Search parameters select a rehearsal; they are never part of an on-disk filename.
  // Match the raw pathname against the existing allowlist, without decoding traversal.
  const url = (req.url || '/').split('?', 1)[0];
  if (url === '/__qingyuan_launcher') { res.setHeader('Cache-Control','no-store'); return res.end(tag); }
  const file = url === '/' ? 'index.html' : url.replace(/^\//, '');
  if (!/^(?:(?:index|portrait-studio)\.html|assets\/[\w.-]+\.(?:js|css)|assets\/han19-[A-Za-z0-9_-]+\.glb)$/.test(file)) {
    res.writeHead(404); return res.end();
  }
  fs.readFile(path.join(root, file), (error, data) => {
    if (error) { res.writeHead(404); return res.end(); }
    const ext=path.extname(file);
    const headers={ 'Content-Type': mime[ext], 'X-Content-Type-Options': 'nosniff' };
    if(ext==='.html')headers['Cache-Control']='no-store';
    res.writeHead(200, headers);
    res.end(data);
  });
});
function open(port) {
  const url = 'http://' + host + ':' + port + (entry === 'index.html' ? '/' : '/' + entry);
  console.log(url);
  if (process.platform !== 'win32' || process.env.QY_NO_BROWSER === '1') return;
  const child = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide:true, stdio:'ignore' });
  child.on('error', () => console.log('Open the URL above in your browser.'));
}
// localStorage is scoped to the exact address. Never silently start on a
// different port and present a new blank save when the regular address is busy.
const port = 5173;
const occupied = () => {
  console.error('localhost:5173 is already in use. Close the old game command window or stop the other local server, then open the game again. No save data was changed.');
  process.exitCode = 1;
};
server.on('error', error => {
  if (error.code !== 'EADDRINUSE') { console.error(error.message); process.exitCode = 1; return; }
  const request = http.get({ host, port, path:'/__qingyuan_launcher', timeout:600 }, response => {
    let body = '';
    response.setEncoding('utf8');
    response.on('data', chunk => { body = (body + chunk).slice(0,128); });
    response.on('end', () => body === tag ? open(port) : occupied());
  });
  request.on('timeout', () => request.destroy());
  request.on('error', occupied);
});
server.on('listening', () => { console.log('Keep this window open while playing.'); open(port); });
server.listen(port, host);
