// Random play in a real browser, to find crashes and states that cannot be: node tools/monkey.js [seed] [steps] [size: 2 or 3]
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.png':'image/png'};
const server = http.createServer((req, res) => { const f = path.join(ROOT, req.url.split('?')[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e || !f.startsWith(ROOT + path.sep)){ res.writeHead(404); return res.end(); } res.writeHead(200, {'content-type':TYPES[path.extname(f)] || 'application/octet-stream'}); res.end(d); }); });
let seed = +process.argv[2] || 1; const STEPS = +process.argv[3] || 300;
const R = n => { seed = seed*48271 % 2147483647; return seed % n; };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({args:['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await (await browser.newContext({viewport:{width:390, height:664}, serviceWorkers:'block'})).newPage();
  const log = [], bad = [];
  p.on('pageerror', e => bad.push(e.message + ' after ' + log.slice(-8).join(', '))); p.on('dialog', d => R(4) ? d.accept() : d.dismiss());
  if (process.argv[4] === '2') await p.addInitScript(() => localStorage.setItem('cubeswap-size', '2'));      // third argument 2: the small cube
  await p.goto(`http://127.0.0.1:${server.address().port}/`);
  const ready = () => p.waitForFunction(() => window.__game && !__game.pending && __game.puzzle, null, {timeout:90000});
  await ready(); await p.evaluate(() => __game.endTour());
  const xy = () => [20 + R(350), 80 + R(480)];
  const drag = async (button, hold) => { const [x, y] = xy(); await p.mouse.move(x, y); await p.mouse.down({button}); if (hold) await p.waitForTimeout(500); await p.mouse.move(x + R(240) - 120, y + R(240) - 120, {steps:4}); await p.mouse.up({button}); };
  const press = k => p.keyboard.press(k);
  const click = async sel => { if (await p.isVisible(sel)) await p.click(sel, {timeout:2000}).catch(() => {}); };
  const MOTIFS = ['pebbles', 'town', 'gyroid', 'mrihead', 'skull', 'sea', 'rubik', 'foam', 'mountains'];
  const actions = {
    tap:async () => { await p.mouse.click(...xy()); }, drag:() => drag('left'), hold:() => drag('left', true), right:() => drag('right'),
    wheel:() => p.mouse.wheel(0, R(600) - 300), undo:() => click('#undo'), hint:() => click('#hint'), glass:() => click('#glassmode'), rot:() => click('#rothint'),
    solve:async () => { if (!R(3)) await click('#solvebtn'); }, slice:() => click('#slicebtn'), pack:() => press('Space'), nudge:() => press(['Shift+ArrowLeft','Shift+ArrowUp','Shift+ArrowRight'][R(3)]), next:() => click('#next'),
    menu:async () => { await click('#menubtn'); if (R(2)) await click(R(2) ? '[data-sect=modes]' : '[data-sect=settings]'); await click(['#newpuz','#lvup','#lvdn','#heavy','#rubik','#daily','#seethru','#slicereset','#sound','#tourbtn','#duel','#relax','#lang'][R(13)]); if (await p.isVisible('#menu.show')) await click('#menubtn'); },
    tour:() => click(R(2) ? '#tourskip' : '#tourend'), album:async () => { await click('#menubtn'); await click('#albumbtn'); await click('#album .card'); await press('Escape'); await press('Escape'); },
    motif:async () => { if (!R(3)) await p.evaluate(m => { const s = document.getElementById('motif'); s.value = m; s.dispatchEvent(new Event('change')); }, MOTIFS[R(MOTIFS.length)]); },
    resize:() => p.setViewportSize(R(2) ? {width:390, height:664} : {width:844, height:390}),
    reload:async () => { if (!R(4)){ await p.waitForTimeout(2200); await p.reload(); await ready(); } }
  };
  const names = Object.keys(actions);
  for (let i=0;i<STEPS && !bad.length;i++){
    const a = names[R(names.length)]; log.push(a);
    await actions[a](); await p.waitForTimeout(60 + R(200)); await ready();      // (a change of language reloads the page)
    const wrong = await p.evaluate(() => { const g = __game;
      if (new Set(g.state).size !== g.grid**3 || g.cubes.length !== g.grid**3) return 'a cube is lost';
      if (g.moves < 0) return 'negative moves';
      if (!Number.isFinite(g.dist) || !Number.isFinite(g.root.position.x + g.root.quaternion.w)) return 'view is not a number';
      if (g.SOFF.some(o => !Number.isFinite(o.length()))) return 'offset is not a number'; });
    if (wrong) bad.push(wrong + ' after ' + log.slice(-8).join(', '));
  }
  // nothing may stay blocked
  await p.waitForTimeout(2500); await ready(); await p.keyboard.press('Escape');
  if (!bad.length && await p.evaluate(() => { const before = __game.state.join(); __game.swapSlots(0, 1); return before === __game.state.join(); })) bad.push('input stays blocked (busy) after ' + log.slice(-8).join(', '));
  console.log(bad.length ? 'FAIL\n' + bad.join('\n') : `ok (${STEPS} steps)`);
  await browser.close(); server.close(); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
