// Smoke test in a real browser: node tools/test.js   (needs Playwright; serves the folder itself)
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = {'.html':'text/html', '.js':'text/javascript', '.webp':'image/webp', '.png':'image/png', '.webmanifest':'application/manifest+json'};
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (err, data) => { if (err || !f.startsWith(ROOT)){ res.writeHead(404); return res.end(); } res.writeHead(200, {'content-type':TYPES[path.extname(f)] || 'application/octet-stream'}); res.end(data); });
});
let failed = 0;
const check = (name, ok, extra = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) failed++; };

(async () => {
  await new Promise(r => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch({args:['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const errors = [];
  const open = async (query = '', options = {}) => {
    const ctx = await browser.newContext({viewport:{width:390, height:664}, hasTouch:true, serviceWorkers:'block', ...options});
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(url + query); await ready(p); await p.evaluate(() => __game.endTour());
    return p;
  };
  const ready = p => p.waitForFunction(() => window.__game && !__game.pending && __game.puzzle && __game.root.visible, null, {timeout:90000});
  // the same link gives the same picture and the same mixing on two devices
  const print = p => p.evaluate(() => JSON.stringify([__game.puzzle.m, __game.state, __game.cubes.map(c => c.userData.piece ? c.userData.piece.geometry.attributes.position.count : 0)]));
  for (const code of ['forest.3.0.abc123.xyz789', 'pebbles.5.1.77.88', 'lego.4.2.5.6']){
    const a = await open('?p=' + code), b = await open('?p=' + code);
    check('link ' + code + ' is the same puzzle twice', await print(a) === await print(b));
    await a.context().close(); await b.context().close();
  }
  const p = await open('?p=town.1.0.5.9');
  check('a link sets the level', await p.evaluate(() => __game.puzzle.level) === 1);
  check('the address is clean again', p.url() === url, p.url());
  // solve by swapping: stars, moves and time appear
  await p.evaluate(async () => {
    for (;;){ const s = __game.state, i = s.findIndex((c, k) => c !== k); if (i < 0 || __game.solved) break; __game.swapSlots(i, s.indexOf(i)); await new Promise(r => setTimeout(r, 600)); }
  });
  const msg = await p.evaluate(() => document.getElementById('msg').innerText);
  check('solved message with stars and time', /★★★/.test(msg) && /\d:\d\d/.test(msg), JSON.stringify(msg));
  // the puzzle of the day
  await p.click('#menubtn'); await p.click('#daily'); await p.waitForTimeout(300); await ready(p);
  check('puzzle of the day', await p.evaluate(() => !!__game.puzzle.daily));
  const before = await print(p); await p.waitForTimeout(2500); await p.reload(); await ready(p);
  check('it is still there after a reload', before === await print(p) && await p.evaluate(() => !!__game.puzzle.daily));
  for (const mode of ['rubik', 'heavy', 'normal']){ await p.evaluate(m => __game.setMode(m), mode); await p.waitForTimeout(300); await ready(p); check('mode ' + mode, await p.evaluate(() => __game.puzzle.mode) === mode); }
  check('no errors on the page', !errors.length, errors.join(' | '));
  await browser.close(); server.close(); process.exit(failed ? 1 : 0);
})();
