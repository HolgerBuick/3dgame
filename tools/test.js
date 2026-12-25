// Smoke test in a real browser: node tools/test.js   (needs Playwright; serves the folder itself)
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.webmanifest':'application/manifest+json'};
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (err, data) => { if (err || !f.startsWith(ROOT + path.sep)){ res.writeHead(404); return res.end(); } res.writeHead(200, {'content-type':TYPES[path.extname(f)] || 'application/octet-stream'}); res.end(data); });
});
let failed = 0;
const check = (name, ok, extra = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) failed++; };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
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
  await de.click('#menubtn'); await de.click('[data-sect=modes]'); await de.click('[data-sect=settings]'); await de.click('#tourbtn');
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
  const facts = await p.evaluate(async () => { const {FACTS} = await import('./js/facts.js'); return [...document.querySelectorAll('#motif option')].map(o => o.value).filter(m => m !== 'mix' && m !== 'photo' && !(FACTS[m] && FACTS[m].length === 2)); });
  check('a text for every motif', !facts.length, facts.join());
  // a puzzle from an own photo: 27 different pieces, stays after a reload
  const ph = await open('?p=town.1.0.5.9');
  const shot = await ph.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 400, 300); bg.addColorStop(0, '#1d4ed8'); bg.addColorStop(1, '#fde68a'); g.fillStyle = bg; g.fillRect(0, 0, 400, 300);
    g.fillStyle = '#dc2626'; g.beginPath(); g.arc(200, 150, 90, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 90px sans-serif'; g.fillText('AB', 140, 185); return c.toDataURL('image/png'); });
  await ph.setInputFiles('#photofile', {name:'a.png', mimeType:'image/png', buffer:Buffer.from(shot.split(',')[1], 'base64')});
  await ph.waitForFunction(() => !__game.pending && __game.puzzle.m === 'photo', null, {timeout:60000});
  check('photo puzzle with 27 pieces', await ph.evaluate(() => __game.cubes.filter(c => c.userData.piece).length) === 27);
  await ph.waitForTimeout(3500); await ph.screenshot({path:require('os').tmpdir() + '/cube-swap-photo.png'});
  await ph.reload(); await ready(ph);
  check('photo puzzle after a reload', await ph.evaluate(() => __game.puzzle.m) === 'photo');
  await ph.click('#solvebtn'); await ph.waitForTimeout(6000);
  check('the solved photo faces the player', await ph.evaluate(() => Math.abs(__game.root.quaternion.w) > .999));
  await ph.screenshot({path:require('os').tmpdir() + '/cube-swap-photo-solved.png'});
  // the puzzle of the day is the same for everybody, and each press gives the same again
  const days = [];
  for (let n=0;n<2;n++){ const d = await open('?p=town.1.0.5.9'); await d.click('#menubtn'); await d.click('#daily'); await d.waitForTimeout(300); await ready(d); days.push(await print(d));
    if (!n){ await d.click('#menubtn'); await d.click('#daily'); await d.waitForTimeout(300); await ready(d); days.push(await print(d)); }
    else { await d.click('#menubtn'); await d.click('#newpuz'); await d.waitForTimeout(300); await ready(d); check('the own level comes back after the daily puzzle', await d.evaluate(() => __game.puzzle.level) === 1); }
    await d.context().close(); }
  check('daily puzzle equal on two devices and twice', new Set(days).size === 1, String(new Set(days).size));
  // shared links as the game makes them: several, so that large seeds are among them
  const sh = await open(); let good = 0;
  await sh.evaluate(() => { window.shared = null; Object.defineProperty(navigator, 'share', {value:async d => { window.shared = d; }, configurable:true}); });
  for (let n=0;n<6;n++){
    await sh.click('#menubtn'); await sh.click('#newpuz'); await sh.waitForTimeout(300); await ready(sh);
    await sh.evaluate(() => { window.shared = null; }); await sh.click('#menubtn'); await sh.click('#share'); await sh.waitForFunction(() => window.shared);
    const link = await sh.evaluate(() => window.shared.url), friend = await open(link.slice(link.indexOf('?')));
    if (await print(friend) === await print(sh)) good++; else console.log('     link failed:', link);
    await friend.context().close();
  }
  check('shared links open the same puzzle', good === 6, good + ' of 6');
  // a solved puzzle counts only once
  const once = await open('?p=town.1.0.5.9');
  await once.evaluate(async () => { for (;;){ const s = __game.state, i = s.findIndex((c, k) => c !== k); if (i < 0 || __game.solved) break; __game.swapSlots(i, s.indexOf(i)); await new Promise(r => setTimeout(r, 600)); }
    for (let n=0;n<2;n++){ __game.swapSlots(0, 1); await new Promise(r => setTimeout(r, 700)); } });
  const counted = await once.evaluate(() => [JSON.parse(localStorage.getItem('cubeswap-album')).town.n, JSON.parse(localStorage.getItem('cubeswap-best'))['normal-1'].moves]);
  check('swapping back and forth records nothing', counted[0] === 1 && counted[1] === 5, counted.join());
  // duel: a good swap scores and keeps the turn, a bad one passes it on
  const du = await open('?p=town.2.0.5.9', {locale:'de-DE'});
  await du.click('#menubtn'); await du.click('[data-sect=modes]'); await du.click('#duel'); await du.waitForTimeout(1500); await ready(du);
  const swap = good => du.evaluate(async good => { const s = __game.state, i = s.findIndex((c, k) => c !== k), j = good ? s.indexOf(i) : s.findIndex((c, k) => k !== i && c !== k && c !== i && s[i] !== k); __game.swapSlots(i, j); await new Promise(r => setTimeout(r, 700)); return document.getElementById('duelbar').innerText + '|' + document.querySelector('#duelbar .turn')?.textContent; }, good);
  let bar = await swap(false); check('a miss passes the turn', /\|Spieler 2/.test(bar), JSON.stringify(bar));
  bar = await swap(true); check('a hit scores and keeps the turn', /\|Spieler 2: [12]/.test(bar), JSON.stringify(bar));
  await du.evaluate(async () => { for (;;){ const s = __game.state, i = s.findIndex((c, k) => c !== k); if (i < 0 || __game.solved) break; __game.swapSlots(i, s.indexOf(i)); await new Promise(r => setTimeout(r, 600)); } });
  check('the duel names a winner and leaves the records alone', /gewinnt|Unentschieden/.test(await du.textContent('#msg')) && await du.evaluate(() => !localStorage.getItem('cubeswap-best')));
  await du.screenshot({path:require('os').tmpdir() + '/cube-swap-duel.png'});
  const end = await du.textContent('#duelbar'); await du.evaluate(async () => { __game.swapSlots(0, 1); await new Promise(r => setTimeout(r, 700)); });
  check('no more points once the duel is decided', end === await du.textContent('#duelbar') && await du.evaluate(() => __game.solved));
  await du.click('#menubtn'); await du.click('[data-sect=modes]'); await du.click('#relax'); await du.waitForTimeout(3500);
  await du.click('#menubtn'); await du.screenshot({path:require('os').tmpdir() + '/cube-swap-menu.png'});
  check('duel and relax texts translated', !(await du.evaluate(() => [...__game.missing])).length, JSON.stringify(await du.evaluate(() => [...__game.missing])));
  // the small cube: 8 pieces of the same picture, kept after a reload and after the puzzle of the day (always 3×3×3)
  const sm = await open('?p=town.3.0.5.9', {locale:'de-DE'}), size = () => sm.evaluate(() => [__game.grid, __game.cubes.length, __game.cubes.filter(c => c.userData.piece).length, __game.puzzle.m].join());
  const tapMenu = async (id, sect) => { await sm.click('#menubtn'); if (sect && !await sm.isVisible(id)) await sm.click(`[data-sect=${sect}]`); await sm.click(id); await sm.waitForTimeout(300); await ready(sm); };
  await tapMenu('#small', 'modes'); check('small cube shows the same picture in 8 pieces', await size() === '2,8,8,town', await size());
  check('each cube holds the layer of the touched side', await sm.evaluate(() => __game.slots.every((_, s) => [0,1,2].every(a => { const L = __game.layerOf(s, a); return L && L.length === 4 && L.includes(s); }))));
  await sm.waitForTimeout(2500); await sm.reload(); await ready(sm); check('small cube after a reload', await size() === '2,8,8,town', await size());
  await tapMenu('#daily'); check('the puzzle of the day is 3×3×3', (await size()).startsWith('3,27,27'), await size());
  await tapMenu('#newpuz'); check('then the small cube again', (await size()).startsWith('2,8,8'), await size());
  const s2 = await open('?p=forest.3.0.abc123.xyz789.2'), s3 = await open('?p=forest.3.0.abc123.xyz789.2'); check('a link carries the size', await print(s2) === await print(s3) && await s2.evaluate(() => __game.grid) === 2 && await s2.evaluate(() => !localStorage.getItem('cubeswap-size')));
  await s2.setInputFiles('#photofile', {name:'a.png', mimeType:'image/png', buffer:Buffer.from(shot.split(',')[1], 'base64')}); await s2.waitForFunction(() => !__game.pending && __game.puzzle.m === 'photo', null, {timeout:60000});
  check('photo puzzle in the size that was chosen', await s2.evaluate(() => __game.cubes.length) === 27);
  // Rubik's Cube: the picture may be complete but turned as a whole. It counts, nothing jumps on the screen, and undo still works.
  for (const code of ['town.1.2.5.9', 'town.1.2.5.9.2']){
    const r = await open('?p=' + code), res = await r.evaluate(async () => {
      const g = __game, G = g.grid, wait = t => new Promise(r => setTimeout(r, t)), up = g.root.position.clone().set(0, 1, 0), L = l => [...g.slots.keys()].filter(s => Math.floor(s/G)%G === l);
      g.solveNow(); for (const c of g.cubes){ c.userData.rot.identity(); c.userData.rotVis.identity(); }
      for (let l=0;l<G-1;l++) g.commitTurn(L(l), up.clone(), 1);
      const look = () => { g.root.updateMatrixWorld(true); const inv = g.root.quaternion.clone(); return g.cubes.map(c => { const s = g.state.indexOf(g.cubes.indexOf(c)); return g.slots[s].clone().applyQuaternion(inv).toArray().concat(inv.clone().multiply(c.userData.rot).normalize().toArray().map(v => Math.abs(v))); }); };
      const settled = g.wholeTurn; g.commitTurn(L(G-1), up.clone(), 1); const before = look(), complete = !!settled(); g.settleWholeTurn(); const after = look();
      const same = before.every((v, i) => v.every((x, k) => Math.abs(x - after[i][k]) < 1e-4)); const home = g.isSolved() && !g.wholeTurn();
      g.commitTurn(L(0), up.clone(), 1); for (let l=1;l<G;l++){ g.startTurn(L(l), up.clone(), 0, 1, true); await wait(900); }      // now turned like a player does it: the last turn solves
      const won = g.solved; document.getElementById('undo').click(); await wait(900);
      return [complete, same, home, won, !g.isSolved()]; });
    check('cube turned as a whole counts as solved: ' + code, res.every(Boolean), res.join());
    await r.context().close();
  }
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
  await o.click('#menubtn'); await o.click('[data-sect=settings]'); await o.click('#offline');
  for (let i=0;i<120 && await stored() < 18;i++) await o.waitForTimeout(500);
  check('all scans saved on request', await stored() === 18, String(await stored()));
  await o.context().setOffline(true); await o.reload(); await ready(o);
  check('starts offline', true);
  // a program file that is missing in one of the two lists would be missing offline, or its updates would go unnoticed
  const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const program = ['style.css', ...fs.readdirSync(path.join(ROOT, 'js')).map(f => 'js/' + f)];
  const inSw = read('sw.js').match(/const FILES = \[(.*?)\]/)[1], inUpdate = read('js/pwa.js').match(/const CODE_FILES = \[(.*?)\]/)[1];
  const forgotten = program.filter(f => !inSw.includes(`'${f}'`) || (f !== 'js/genworker.js' && !inUpdate.includes(`'${f}'`)));
  check('every program file is stored offline and watched for updates', !forgotten.length, forgotten.join(' '));
  check('no errors on the page', !errors.length, errors.join(' | '));
  await browser.close(); server.close(); process.exit(failed ? 1 : 0);
})();
