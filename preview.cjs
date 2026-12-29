const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  res.setHeader('Cache-Control', 'no-store');
  if (url === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const readme = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8');
    res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sneha Singh · README preview</title>
<style>:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#0d1117;color:#e6edf3;font:14px system-ui,sans-serif}main{max-width:1120px;margin:auto;padding:28px clamp(8px,2.8vw,32px) 16px;border:1px solid #30363d}header{font:13px Consolas,monospace;margin-bottom:24px}header span{color:#9198a1}p{margin:0 0 16px}img{vertical-align:middle}p:has(a){text-align:justify;text-align-last:justify}a{color:inherit}</style><main><header><b>Sn3h4DEV</b> / README<span>.md</span></header>${readme.replaceAll('(prefers-color-scheme: dark)', 'all')}</main></html>`);
  } else if (/^\/assets\/[a-z-]+\.svg$/.test(url) && fs.existsSync(path.join(__dirname, url))) {
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    fs.createReadStream(path.join(__dirname, url)).pipe(res);
  } else {
    res.writeHead(404).end();
  }
}).listen(Number(process.env.PORT || 4176), '127.0.0.1');


