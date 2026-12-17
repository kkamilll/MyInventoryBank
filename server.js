const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = Number(process.env.PORT) || 3456;
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'dane');
const BACKUP_DIR = path.join(DATA_DIR, 'kopie');
const DATA_FILE = path.join(DATA_DIR, 'magazynek.json');
const MAX_BODY_BYTES = 25 * 1024 * 1024;
const MAX_BACKUPS = 36;

// Only these files are served to the browser. Everything else (data, server code) stays private.
const STATIC_FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'application/javascript; charset=utf-8'],
  '/xlsx-export.js': ['xlsx-export.js', 'application/javascript; charset=utf-8']
};

const ALLOWED_HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const ALLOWED_ORIGINS = new Set([`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`]);

function ensureDirs() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function isAllowedHost(req) {
  return ALLOWED_HOSTS.has(String(req.headers.host || '').toLowerCase());
}

function isTrustedWrite(req) {
  return isAllowedHost(req) &&
    ALLOWED_ORIGINS.has(req.headers.origin) &&
    String(req.headers['content-type'] || '').startsWith('application/json');
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function validateState(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Oczekiwano obiektu z danymi magazynku');
  }
  if (!Array.isArray(payload.racks) || !Array.isArray(payload.products)) {
    throw new Error('Niepoprawna struktura magazynku');
  }
  if (payload.movements != null && !Array.isArray(payload.movements)) {
    throw new Error('Niepoprawna historia ruchów');
  }
  if (payload.closedMonths != null && !Array.isArray(payload.closedMonths)) {
    throw new Error('Niepoprawne archiwum inwentaryzacji');
  }
  if (payload.racks.length > 100 || payload.products.length > 100000) {
    throw new Error('Dane magazynku są zbyt duże');
  }
  return payload;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Dane są zbyt duże'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(Object.assign(new Error('Niepoprawny JSON'), { status: 400 }));
      }
    });
    req.on('error', () => reject(Object.assign(new Error('Nie udało się odczytać danych'), { status: 400 })));
  });
}

function writeFileAtomic(file, content) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, file);
}

function createDailyBackup(rawJson) {
  try {
    const today = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(path.join(BACKUP_DIR, `magazynek-kopia-${today}.json`), rawJson, 'utf8');

    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.startsWith('magazynek-kopia-') && f.endsWith('.json'))
      .sort();
    while (files.length > MAX_BACKUPS) {
      fs.unlinkSync(path.join(BACKUP_DIR, files.shift()));
    }
  } catch (err) {
    console.error('Błąd tworzenia kopii zapasowej:', err.message);
  }
}

async function handleApi(req, res, pathname) {
  if (pathname === '/api/data' && req.method === 'GET') {
    if (!fs.existsSync(DATA_FILE)) {
      sendJson(res, 200, { exists: false, data: null });
      return;
    }
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    sendJson(res, 200, { exists: true, data: parsed });
    return;
  }

  if ((pathname === '/api/data' || pathname === '/api/snapshot') && req.method === 'POST') {
    if (!isTrustedWrite(req)) {
      sendJson(res, 403, { ok: false, error: 'Żądanie odrzucone' });
      return;
    }
    const payload = await readJsonBody(req);
    ensureDirs();

    if (pathname === '/api/data') {
      let validated;
      try {
        validated = validateState(payload);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
        return;
      }
      const pretty = JSON.stringify(validated, null, 2);
      writeFileAtomic(DATA_FILE, pretty);
      createDailyBackup(pretty);
      sendJson(res, 200, { ok: true, savedAt: new Date().toISOString() });
      return;
    }

    if (!payload || typeof payload !== 'object' || !payload.data || typeof payload.data !== 'object') {
      sendJson(res, 400, { ok: false, error: 'Niepoprawny raport inwentaryzacji' });
      return;
    }
    const safeLabel = String(payload.label || 'inwentaryzacja')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 50);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    fs.writeFileSync(
      path.join(BACKUP_DIR, `zamkniecie-${safeLabel}-${stamp}.json`),
      JSON.stringify(payload.data, null, 2),
      'utf8'
    );
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 404, { ok: false, error: 'Nie znaleziono' });
}

const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');

  // Blocks DNS-rebinding: only requests addressed to localhost are answered.
  if (!isAllowedHost(req)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let pathname;
  try {
    pathname = new URL(req.url, `http://localhost:${PORT}`).pathname;
  } catch (_) {
    res.writeHead(400);
    res.end();
    return;
  }

  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname).catch(err => {
      console.error('Błąd API:', err.message);
      if (!res.headersSent) sendJson(res, err.status || 500, { ok: false, error: err.message });
    });
    return;
  }

  const entry = STATIC_FILES[pathname];
  if (!entry || (req.method !== 'GET' && req.method !== 'HEAD')) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Nie znaleziono pliku');
    return;
  }
  const [file, contentType] = entry;
  res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-cache' });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(path.join(ROOT_DIR, file)).pipe(res);
});

function openBrowser(url) {
  if (process.argv.includes('--no-open')) return;
  const cmd = process.platform === 'win32' ? `start "" "${url}"`
    : process.platform === 'darwin' ? `open "${url}"`
    : `xdg-open "${url}"`;
  exec(cmd);
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`Magazynek już działa pod adresem http://localhost:${PORT}`);
    openBrowser(`http://localhost:${PORT}`);
    process.exit(0);
  }
  console.error('Błąd serwera:', err);
  process.exit(1);
});

ensureDirs();
server.listen(PORT, '127.0.0.1', () => {
  const url = `http://localhost:${PORT}`;
  console.log('====================================================');
  console.log('  MAGAZYNEK — URUCHOMIONY');
  console.log(`  Adres w przeglądarce: ${url}`);
  console.log(`  Dane zapisywane są w: ${DATA_FILE}`);
  console.log('  (Nie zamykaj tego okna podczas pracy)');
  console.log('====================================================');
  openBrowser(url);
});
