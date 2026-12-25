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
  // German: every text of the page has a translation
  const de = await open('?p=gyroid.1.0.5.9', {locale:'de-DE'});
  await de.click('#menubtn'); await de.click('#tourbtn');
  for (let i=0;i<12 && await de.isVisible('#tourskip');i++){ await de.click('#tourskip'); await de.waitForTimeout(100); }
  await de.click('#tourend'); await de.click('#motifwrap'); await de.click('#motifwrap'); await de.click('#solvebtn'); await de.waitForTimeout(1500);
  const words = await de.evaluate(() => [...__game.missing]);
  check('German is complete', !words.length, JSON.stringify(words));
  check('German is shown', /Gelöst/i.test(await de.evaluate(() => document.getElementById('msg').textContent)));
  await de.screenshot({path:process.env.SHOT || require('os').tmpdir() + '/cube-swap-de.png'});
  // the album: a solved picture is in it, with its text
  const al = await open('?p=town.1.0.5.9', {locale:'de-DE'});
  await al.evaluate(async () => { for (;;){ const s = __game.state, i = s.findIndex((c, k) => c !== k); if (i < 0 || __game.solved) break; __game.swapSlots(i, s.indexOf(i)); await new Promise(r => setTimeout(r, 600)); } });
  check('new sticker and achievements announced', /Neu im Album/.test(await al.evaluate(() => document.getElementById('msg').textContent)) && /Erstes Bild/.test(await al.evaluate(() => document.getElementById('msg').textContent)));
  await al.click('#menubtn'); await al.click('#albumbtn');
  check('album counts it', await al.textContent('#albumcount') === '1 von 64', await al.textContent('#albumcount'));
  await al.click('#album .card:not(.open)');
  check('its card tells something', /Städten/.test(await al.textContent('#cardbox')));
  await al.screenshot({path:require('os').tmpdir() + '/cube-swap-card.png'});
  await al.click('#cardbox button:not(.go)'); await al.screenshot({path:require('os').tmpdir() + '/cube-swap-album.png'});
  check('album texts translated', !(await al.evaluate(() => [...__game.missing])).length, JSON.stringify(await al.evaluate(() => [...__game.missing])));
  await al.click('#albumclose'); await al.waitForTimeout(2500); await al.reload(); await ready(al); await al.waitForTimeout(500);
  check('a reload does not count it twice', await al.evaluate(() => JSON.parse(localStorage.getItem('cubeswap-album')).town.n) === 1);
  // every motif has its sentence
  const facts = await p.evaluate(async () => { const {FACTS} = await import('./js/facts.js'); return [...document.querySelectorAll('#motif option')].map(o => o.value).filter(m => m !== 'mix' && !(FACTS[m] && FACTS[m].length === 2)); });
  check('a text for every motif', !facts.length, facts.join());
  // the undo stack survives a reload
  const u = await open('?p=town.2.0.5.9');
  await u.evaluate(async () => { __game.swapSlots(0, 1); await new Promise(r => setTimeout(r, 700)); });
  const was = await u.evaluate(() => __game.state.join()); await u.waitForTimeout(2500); await u.reload(); await ready(u);
  await u.click('#undo'); await u.waitForTimeout(800);
  check('undo after a reload', await u.evaluate(() => __game.moves) === 0 && was !== await u.evaluate(() => __game.state.join()));
  // offline: nothing big by itself in the browser; everything on request
  const o = await open('', {serviceWorkers:'allow'});
  const stored = () => o.evaluate(async () => (await (await caches.open('cube-swap-scans-1')).keys()).length);
  await o.waitForTimeout(11000);
  check('the browser does not fetch all scans by itself', await stored() < 3, String(await stored()));
  await o.click('#menubtn'); await o.click('#offline');
  for (let i=0;i<120 && await stored() < 18;i++) await o.waitForTimeout(500);
  check('all scans saved on request', await stored() === 18, String(await stored()));
  await o.context().setOffline(true); await o.reload(); await ready(o);
  check('starts offline', true);
  check('no errors on the page', !errors.length, errors.join(' | '));
  await browser.close(); server.close(); process.exit(failed ? 1 : 0);
})();
