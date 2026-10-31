/**
 * Development server for the web build.
 *
 * Starts `expo start --web` and proxies it so every response carries the
 * cross-origin isolation headers required by expo-sqlite (SharedArrayBuffer).
 *
 * Usage: npm run web
 */
import { spawn } from 'node:child_process';
import { createServer, request as httpRequest } from 'node:http';
import { connect } from 'node:net';

const TARGET_PORT = Number(process.env.EXPO_WEB_PORT ?? 8081);
const PORT = Number(process.env.PORT ?? 8080);
const HOST = process.env.HOST ?? '0.0.0.0';

const expo = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['expo', 'start', '--web', '--port', String(TARGET_PORT)],
  { stdio: 'inherit', env: process.env },
);

expo.on('exit', (code) => {
  server.close();
  process.exit(code ?? 0);
});

const server = createServer((req, res) => {
  const proxyReq = httpRequest(
    {
      host: '127.0.0.1',
      port: TARGET_PORT,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: `127.0.0.1:${TARGET_PORT}` },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, {
        ...proxyRes.headers,
        'cross-origin-opener-policy': 'same-origin',
        'cross-origin-embedder-policy': 'require-corp',
        'cross-origin-resource-policy': 'cross-origin',
      });
      proxyRes.pipe(res);
    },
  );

  proxyReq.on('error', () => {
    res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Expo web server is still starting. Refresh in a moment.');
  });

  req.pipe(proxyReq);
});

// Proxy Metro's HMR websocket as well.
server.on('upgrade', (req, socket, head) => {
  const target = connect(TARGET_PORT, '127.0.0.1', () => {
    const headers = Object.entries(req.headers)
      .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
      .join('\r\n');
    target.write(`${req.method} ${req.url} HTTP/1.1\r\n${headers}\r\n\r\n`);
    if (head?.length) target.write(head);
    socket.pipe(target);
    target.pipe(socket);
  });
  target.on('error', () => socket.destroy());
  socket.on('error', () => target.destroy());
});

server.listen(PORT, HOST, () => {
  console.log(`\nWeb dev server: http://localhost:${PORT}`);
  console.log(`Proxying Expo at http://localhost:${TARGET_PORT} with COOP/COEP headers.\n`);
});

function shutdown() {
  expo.kill('SIGINT');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
