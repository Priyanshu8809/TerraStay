// Optional loopback-only demo. Serves the page and accepts validated local inquiries.
'use strict';
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { estimate, contactError } = require('./js/stay');

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.svg': 'image/svg+xml'
};

async function saveInquiry(req, directory) {
  const parts = [];
  let length = 0;
  for await (const part of req) {
    length += part.length;
    if (length > 8192) return 413;
    parts.push(part);
  }
  let input;
  try {
    input = JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch { return 400; }
  if (!input?.contact || contactError(input.contact)) return 422;
  const { name, email, message } = input.contact;
  const quote = input.trip === null ? null : estimate(input.trip || {});
  if (quote?.error || (quote?.blocked && input.trip.alternatives !== true)) return 422;

  const record = {
    created: new Date().toISOString(),
    contact: { name: name.trim(), email, message: message.trim() },
    stay: quote && {
      cabin: quote.cabin.id, arrival: quote.arrival, departure: quote.departure,
      alternatives: Boolean(quote.blocked),
      guests: quote.guests, addOns: quote.items.map(item => item.id), estimatedINR: quote.total
    }
  };
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  await fs.appendFile(path.join(directory, 'inquiries.jsonl'), JSON.stringify(record) + '\n', { mode: 0o600 });
  return 201;
}

function createServer(directory = path.join(__dirname, '.local')) {
  return http.createServer(async (req, res) => {
    const send = (code, body = '', type = 'text/plain; charset=utf-8') => {
      res.writeHead(code, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
      res.end(body);
    };
    try {
      const local = '127.0.0.1:' + req.socket.localPort;
      if (req.headers.host !== local && req.headers.host !== 'localhost:' + req.socket.localPort) {
        return send(403);
      }
      const file = req.url.split('?')[0];
      if (req.method === 'POST' && file === '/api/inquiries') {
        if (req.headers.origin !== 'http://' + req.headers.host) return send(403);
        if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415);
        const status = await saveInquiry(req, directory);
        return send(status, JSON.stringify({ saved: status === 201 }), 'application/json');
      }
      if (!['GET', 'HEAD'].includes(req.method)) return send(405);
      if (file === '/' || file === '/index.html') {
        const html = await fs.readFile(path.join(__dirname, 'index.html'), 'utf8');
        return send(200, html.replace('<html ', '<html data-inbox="local" '), types['.html']);
      }
      if (!/^\/(?:css\/site\.css|js\/(?:site|stay)\.js|assets\/(?:mark\.svg|images\/[a-z-]+\.webp|fonts\/[a-z-]+\.woff2))$/.test(file)) {
        return send(404);
      }
      return send(200, await fs.readFile(path.join(__dirname, file)), types[path.extname(file)]);
    } catch (error) {
      return send(error.code === 'ENOENT' ? 404 : 500);
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const server = createServer();
  server.listen(port, '127.0.0.1', () => {
    console.log('TerraStay is running at http://127.0.0.1:' + server.address().port);
  });
}
module.exports = { createServer };
