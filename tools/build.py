"""Build the app into docs/ (served by GitHub Pages).  Run:  python3 tools/build.py"""
import os, shutil, json, time, sys
from PIL import Image, ImageDraw
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = lambda f: open(os.path.join(R, 'src', f)).read()
data = src('data.json').replace('</', '<\\/')
logic = src('logic.js').replace('__DATA__', data)
js = '\n'.join([src('figure.js'), src('figure3d.js').replace('__BODY3D__', src('body3d.json')), src('figure3x.js'), src('captions3d.js'), '\n'.join(src('moves3d/' + f) for f in sorted(os.listdir(os.path.join(R, 'src', 'moves3d')))), src('social.js'), src('server.js'), src('food.js'), src('body.js'), src('health.js'), src('native.js'), src('timers.js'), src('planner.js'), src('insights.js'), src('recap.js'), src('programs.js'), src('together.js'), src('extras.js'), src('import.js'), src('ui.js')])
css = src('style.css') + '\n' + src('figure.css')
if '--artifact' in sys.argv:
    # the Claude artifact: one self-contained page, no PWA head
    out = sys.argv[sys.argv.index('--artifact') + 1]
    open(out, 'w').write(src('shell_head.html') + '<style>\n' + css + '\n</style>\n' + src('shell_body.html') + '<script>\n' + logic + '\n' + js + '\n</script>\n')
    print('built artifact', out); sys.exit(0)
head = src('shell_head.html').replace('<meta name="claude:viewport-fit-sides" content="cover">', '''<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0f1113">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Iron Ledger">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<script src="config.js"></script>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png?v=2">
<link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon-v2.png">''')
assert 'manifest.webmanifest' in head
html = head + '<style>\n' + css + '\n</style>\n' + src('shell_body.html') + '<script>\n' + logic + '\n' + js + '\n</script>\n'
D = os.path.join(R, 'docs'); os.makedirs(D, exist_ok=True)
open(os.path.join(D, 'index.html'), 'w').write(html)
open(os.path.join(D, '.nojekyll'), 'w').write('')
for f in os.listdir(os.path.join(R, 'assets')):
    if f.endswith('.jpg'): shutil.copy(os.path.join(R, 'assets', f), os.path.join(D, f))
cfg = os.path.join(D, 'config.js')
if not os.path.exists(cfg):
    open(cfg, 'w').write('// Optional: paste your friends server address between the quotes, then commit.\nwindow.IL_SERVER = "";\n')
def icon(n):   # the master icon (assets/icon.svg, rendered to assets/icon-1024.png): a gold plate with a rising progress line
    return Image.open(os.path.join(R, 'assets', 'icon-1024.png')).convert('RGB').resize((n, n), Image.LANCZOS)
for n in (180, 192, 512): icon(n).save(os.path.join(D, 'icon-%d.png' % n))
icon(180).save(os.path.join(D, 'apple-touch-icon-v2.png'))   # new name so phones don't reuse an old cached icon
json.dump({"name": "Iron Ledger", "short_name": "Iron Ledger", "start_url": "./", "scope": "./", "display": "standalone", "background_color": "#0f1113", "theme_color": "#0f1113",
           "icons": [{"src": "icon-192.png?v=2", "sizes": "192x192", "type": "image/png"}, {"src": "icon-512.png?v=2", "sizes": "512x512", "type": "image/png", "purpose": "any"}]},
          open(os.path.join(D, 'manifest.webmanifest'), 'w'), indent=1)
open(os.path.join(D, 'sw.js'), 'w').write('''// Iron Ledger offline cache: app shell network-first, pictures cached as they are used.
const V = 'il-%d';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(['./', 'index.html', 'manifest.webmanifest', 'icon-192.png']))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// rest alerts: the friends server sends an empty push when rest is over
self.addEventListener('push', e => { e.waitUntil(self.registration.showNotification('Rest is over', { body: 'Time for your next set.', tag: 'rest', renotify: true, icon: 'icon-192.png', badge: 'icon-192.png' })); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { for (const c of cs) { if ('focus' in c) return c.focus(); } return clients.openWindow('./'); })); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;
  const nav = r.mode === 'navigate', shell = nav || /(index\\.html|config\\.js)$/.test(u.pathname);
  e.respondWith(shell
    ? fetch(r).then(x => { const cp = x.clone(); caches.open(V).then(c => c.put(nav ? 'index.html' : r, cp)); return x; }).catch(() => caches.match(nav ? 'index.html' : r))
    : caches.match(r).then(m => m || fetch(r).then(x => { if (x.ok) { const cp = x.clone(); caches.open(V).then(c => c.put(r, cp)); } return x; })));
});
''' % int(time.time()))
print('built docs/', round(len(html) / 1024), 'KB')
