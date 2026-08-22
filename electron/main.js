import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import { fileURLToPath } from 'url';
import * as http from 'http';
import * as fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let server = null;

app.name = 'Command Center Decision Support Dashboard';
const userDataPath = path.join(app.getPath('appData'), 'command-center');
app.setPath('userData', userDataPath);
app.setAppUserModelId('com.group11.dashboard');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function startStaticServer(outDir) {
  return new Promise((resolve) => {
    server = http.createServer((req, res) => {
      let reqPath = decodeURIComponent(req.url.split('?')[0]);
      if (reqPath === '/') reqPath = '/index.html';

      let filePath = path.join(outDir, reqPath);
      const exists = fs.existsSync(filePath);
      const isDir = exists && fs.statSync(filePath).isDirectory();

      if (!exists || isDir) {
        filePath = path.join(outDir, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      fs.readFile(filePath, (err, data) => {
        if (err) {
          console.error(`[Server 404] ${reqPath} -> ${filePath}`, err);
          res.writeHead(404);
          res.end('Not found');
        } else {
          res.writeHead(200, { 'Content-Type': contentType });
          res.end(data);
        }
      });
    });

    server.listen(43002, '127.0.0.1', () => {
      const port = server.address().port;
      console.log(`[Static Server] Running on http://127.0.0.1:${port} serving ${outDir}`);
      resolve(port);
    });
  });
}

async function createWindow() {
  const mainWindow = new BrowserWindow({
    title: 'Command Center Decision Support Dashboard',
    icon: path.join(__dirname, '../src/frontend/imports/cc-logo.png'),
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (!app.isPackaged) {
    mainWindow.loadURL('http://localhost:3002');
    mainWindow.webContents.openDevTools();
  } else {
    const outDir = path.join(__dirname, '../out');
    console.log('[Electron] Out directory:', outDir);
    const port = await startStaticServer(outDir);
    mainWindow.loadURL(`http://127.0.0.1:${port}`);
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (server) server.close();
  if (process.platform !== 'darwin') app.quit();
});
