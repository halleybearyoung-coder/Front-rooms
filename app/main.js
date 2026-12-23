// The Abandoned, as an app. A window with the game in it: every file comes from inside the app, so it plays with no internet.
// Only co-op and the leaderboard go online, and only to the game's own Firebase project.
const { app, BrowserWindow, Menu, ipcMain, protocol, session, shell, systemPreferences } = require('electron');
const fs = require('fs'), path = require('path');

const GAME = path.join(__dirname, 'game'), HOME = 'app://game/index.html', MAC = process.platform === 'darwin', windowed = process.argv.includes('--windowed');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.glb': 'model/gltf-binary', '.txt': 'text/plain; charset=utf-8' };
const CSP = ["default-src 'self'", "script-src 'self' 'unsafe-inline' https://*.firebaseio.com", "style-src 'self' 'unsafe-inline'", "font-src 'self' data:", "img-src 'self' data: blob:", "media-src 'self' data: blob:", "worker-src 'self' blob:", "connect-src 'self' data: blob: https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com", "frame-src https://*.firebaseio.com", "object-src 'none'", "base-uri 'none'"].join('; ');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu'); // laptops with two graphics chips: use the good one

const state = path.join(app.getPath('userData'), 'window.json'); let win = null;
const remembered = () => { try { return JSON.parse(fs.readFileSync(state, 'utf8')); } catch { return { full: true }; } };
const remember = (o) => { if (windowed) return; try { fs.mkdirSync(path.dirname(state), { recursive: true }); fs.writeFileSync(state, JSON.stringify(o)); } catch { /* it just won't be remembered */ } };

function serve(req) {
  const url = new URL(req.url), file = path.normalize(path.join(GAME, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  if (url.host !== 'game' || !file.startsWith(GAME + path.sep)) return new Response('', { status: 403 });
  return fs.promises.readFile(file).then((b) => new Response(b, { headers: { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'content-security-policy': CSP, 'cache-control': 'no-cache' } }), () => new Response('', { status: 404 }));
}

function open() {
  const full = !windowed && remembered().full; // (`fullscreen: false` would switch the full screen button off for good on a Mac, so it is only ever said when it is true)
  win = new BrowserWindow({ width: 1280, height: 800, minWidth: 800, minHeight: 500, ...(full ? { fullscreen: true } : {}), backgroundColor: '#000000', show: false, title: 'The Abandoned', icon: MAC ? undefined : path.join(__dirname, 'icon.png'), autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: true, devTools: !app.isPackaged } });
  const w = win.webContents; win.once('ready-to-show', () => { if (!full && !windowed) win.maximize(); win.show(); win.focus(); });
  // the game stays in its window: links go to the real browser, and nothing else is ever loaded in here
  w.on('will-navigate', (e, to) => { if (!to.startsWith('app://game/')) e.preventDefault(); });
  w.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { e.preventDefault(); toggle(); } });
  w.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit' && win) w.reload(); }); // progress is saved as you play
  for (const ev of ['enter-full-screen', 'leave-full-screen']) win.on(ev, () => { const f = win.isFullScreen(); remember({ full: f }); w.send('full', f); });
  win.on('closed', () => { win = null; }); win.loadURL(HOME);
}
function toggle() { if (win) win.setFullScreen(!win.isFullScreen()); }

// No reload, no zoom, no "close tab": in a game Ctrl is crouch and W is forwards, and together they must not shut it.
function menu() {
  if (!MAC) { Menu.setApplicationMenu(null); return; }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: app.name, submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'Window', submenu: [{ label: 'Full Screen', accelerator: 'Ctrl+Cmd+F', click: toggle }, { role: 'minimize' }] },
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('app', serve); menu(); const s = session.defaultSession, ok = new Set(['pointerLock', 'fullscreen']);
    // the mouse, and the microphone only when it is switched on in the menu. It is never recorded or sent anywhere.
    s.setPermissionRequestHandler(async (w, what, done, d) => { if (ok.has(what)) return done(true); if (what !== 'media' || (d.mediaTypes || []).includes('video')) return done(false); done(MAC ? await systemPreferences.askForMediaAccess('microphone') : true); });
    s.setPermissionCheckHandler((w, what) => ok.has(what) || what === 'media');
    ipcMain.on('full', toggle); ipcMain.on('quit', () => app.quit()); ipcMain.handle('is-full', () => !!win && win.isFullScreen());
    app.setAboutPanelOptions({ applicationName: 'The Abandoned', applicationVersion: app.getVersion(), copyright: 'Created by Halley Young. Asteroid Works.', credits: 'Something is watching you.' }); open();
    app.on('activate', () => { if (!win) open(); });
  });
  app.on('window-all-closed', () => app.quit());
}
