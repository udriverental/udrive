import { createServer } from 'http';
import { readFile, stat } from 'fs/promises';
import { extname, join, sep } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
};

const server = createServer(async (req, res) => {
  try {
    let url = req.url.split('?')[0];
    let filePath = join(__dirname, decodeURIComponent(url.endsWith('/') ? url + 'index.html' : url));

    /* Nothing outside this folder, and no hidden files (.git). */
    if (!filePath.startsWith(__dirname + sep) || /[\\/]\./.test(filePath.slice(__dirname.length))) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    await stat(filePath);
    const ext = extname(filePath).toLowerCase();
    const data = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': mime[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

/* PORT override: the fleet-manager repo ships its own serve.mjs on 3000 too, so
   the two can't run side by side without this. PORT=3100 node serve.mjs */
const port = Number(process.env.PORT) || 3000;
/* This Mac only, never other devices on the same Wi-Fi. */
server.listen(port, '127.0.0.1', () => console.log(`UDrive server → http://localhost:${port}`));
