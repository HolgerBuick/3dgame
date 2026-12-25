// The game speaks English and German. The English text is the key; a text without a translation stays as it is.
let stored = null; try { stored = localStorage.getItem('cubeswap-lang'); } catch {}
export const lang = stored === 'de' || stored === 'en' ? stored : /^de\b/i.test(navigator.language || '') ? 'de' : 'en';
export function setLang(l){ try { localStorage.setItem('cubeswap-lang', l); } catch {} }
export const missing = new Set();                       // texts that were asked for but have no translation (for the test)

const DE = {
  // menu and buttons
  'Level':'Level', 'Easier':'Leichter', 'Harder':'Schwerer', 'New puzzle':'Neues Rätsel', 'Puzzle of the day':'Rätsel des Tages', 'Share':'Teilen',
  'Super Heavy: off':'Super Heavy: aus', 'Super Heavy: on':'Super Heavy: an', "Rubik's Cube: off":'Zauberwürfel: aus', "Rubik's Cube: on":'Zauberwürfel: an',
  'Scan view: see-through':'Scan-Ansicht: durchsichtig', 'Reset slice':'Schnitt zurücksetzen', 'Sound: on':'Ton: an', 'Sound: off':'Ton: aus', 'Language: English':'Sprache: Deutsch',
  'How to play':'Spielanleitung', 'Mouse & keyboard':'Maus & Tastatur', 'Mouse and keyboard':'Maus und Tastatur', 'Install':'Installieren', 'Undo':'Rückgängig', 'Hint':'Tipp', 'Show wrongly turned cubes':'Falsch gedrehte Würfel zeigen',
  'Glass':'Glas', 'Glass on':'Glas an', 'Glass off':'Glas aus', 'Slice mode':'Schnittmodus', 'Pattern':'Motiv', 'Solve':'Lösen', 'Update':'Aktualisieren', 'Menu':'Menü',
  'Preview of the finished picture (tap to hide / show)':'Vorschau des fertigen Bildes (antippen zum Aus- und Einblenden)',
  'All pictures work offline ✓':'Alle Bilder auch offline ✓', 'Save all pictures for offline (40 MB)':'Alle Bilder offline speichern (40 MB)', 'Saving the pictures for offline use …':'Die Bilder werden gespeichert …', 'Saving … {k} of {n}':'Speichern … {k} von {n}', 'Not all pictures could be saved – try again later':'Nicht alle Bilder konnten gespeichert werden – später noch einmal versuchen',
  // mouse and keyboard
  'Turn the cube':'Würfel drehen', 'drag · arrow keys':'ziehen · Pfeiltasten', 'Roll':'Kippen', 'Q / E':'Q / E', 'Swap two cubes':'Zwei Würfel tauschen', 'click one, then the other':'erst den einen, dann den anderen anklicken',
  'Pull out a layer':'Schicht herausziehen', 'hold on the middle cube of a side or an edge, then drag · or right-drag · or Shift + drag':'auf dem mittleren Würfel einer Seite oder Kante halten, dann ziehen · oder rechts ziehen · oder Umschalt + ziehen',
  'Only a row / one cube':'Nur eine Reihe / ein Würfel', 'hold 2 / 1 while dragging':'beim Ziehen 2 / 1 halten', 'Put it back':'Zurücksetzen', 'right-click on it':'rechts anklicken',
  'Move the layer of the selected cube':'Schicht des gewählten Würfels schieben', 'Shift + arrow keys':'Umschalt + Pfeiltasten', 'Move everything':'Alles verschieben', 'right-drag beside the cube':'neben dem Würfel rechts ziehen',
  'Zoom':'Zoomen', 'wheel · + / −':'Mausrad · + / −', 'Pack together':'Zusammenpacken', 'space · double-click beside':'Leertaste · Doppelklick daneben', 'Z · Ctrl + Z':'Z · Strg + Z',
  'Hint · glass · new puzzle':'Tipp · Glas · neues Rätsel', 'H · G · N':'H · G · N', 'Next puzzle (when solved)':'Nächstes Rätsel (wenn gelöst)', 'Enter':'Eingabe', 'This list':'Diese Liste', '?':'?', 'OK':'OK',
  // install
  'Install on iPhone / iPad':'Auf iPhone / iPad installieren', 'In Safari tap':'In Safari auf', 'and then':'tippen und dann', '“Add to Home Screen”':'„Zum Home-Bildschirm“',
  'Installed – find Cube Swap on your home screen':'Installiert – Cube Swap liegt auf deinem Startbildschirm',
  // tour
  'Skip step':'Überspringen', '✕ Close':'✕ Schließen', '▶ Play':'▶ Spielen', "You're ready":'Alles klar',
  'Bring every piece back to its place. Open ☰ → How to play to see this tour again.':'Bring jedes Teil an seinen Platz. Unter ☰ → Spielanleitung siehst du diese Einführung wieder.',
  'Drag with one finger.':'Mit einem Finger ziehen.', 'Tap one cube, then another one.':'Tippe einen Würfel an, dann einen anderen.', 'Now tap a second cube.':'Jetzt tippe einen zweiten Würfel an.',
  'Two fingers: pinch open or closed. Twist and move the cube at the same time.':'Zwei Finger: auseinander oder zusammen. Drehen und Verschieben geht gleichzeitig.', 'Two fingers: twist them around each other.':'Zwei Finger umeinander drehen.',
  'Pull a layer out':'Schicht herausziehen',
  'Hold one finger still on the middle cube of a side until its layer shimmers, then slide it anywhere. The middle cube of an edge holds the middle layer, a finger on the seam between two cubes holds both layers.':'Halte einen Finger still auf dem mittleren Würfel einer Seite, bis die Schicht schimmert, und schiebe sie dann. Der mittlere Würfel einer Kante hält die Mittelschicht, ein Finger auf der Fuge hält beide Schichten.',
  'Join again':'Wieder zusammenfügen', 'Tap the moved part and its neighbour with two fingers at the same time.':'Tippe das verschobene Teil und seinen Nachbarn gleichzeitig mit zwei Fingern an.',
  'Double-tap beside the cube: everything goes back to its place.':'Doppelt neben den Würfel tippen: alles rückt an seinen Platz.',
  'Turn a layer':'Schicht drehen', "Rubik's Cube: drag across the cubes to turn a whole layer. Start beside the cube to turn the view.":'Zauberwürfel: über die Würfel ziehen dreht eine ganze Schicht. Neben dem Würfel beginnen dreht die Ansicht.',
  'Turn a cube':'Würfel in sich drehen', 'Super Heavy: tap a cube, then drag over it. It turns and clicks into place. The ⟳ button shows what is still turned wrong.':'Super Heavy: tippe einen Würfel an und ziehe darüber. Er dreht sich und rastet ein. Der Knopf ⟳ zeigt, was noch falsch gedreht ist.',
  'Undo takes back any step – swaps and moves.':'Rückgängig nimmt jeden Schritt zurück.',
  'Drag with the mouse.':'Mit der Maus ziehen.', 'Click one cube, then another one.':'Klicke einen Würfel an, dann einen anderen.', 'Now click a second cube.':'Jetzt klicke einen zweiten Würfel an.',
  'Hold the mouse button on the middle cube of a side (or of an edge: middle layer) until it shimmers, then drag. Or drag with the right button at once. A right-click puts it back.':'Halte die Maustaste auf dem mittleren Würfel einer Seite (oder Kante: Mittelschicht), bis er schimmert, dann ziehe. Oder ziehe gleich mit der rechten Taste. Ein Rechtsklick setzt zurück.',
  'Turn the mouse wheel.':'Am Mausrad drehen.', 'Double-click beside the cube: everything goes back to its place.':'Doppelklick neben den Würfel: alles rückt an seinen Platz.',
  "Rubik's Cube: drag across the cubes to turn a layer.":'Zauberwürfel: über die Würfel ziehen dreht eine Schicht.', 'Super Heavy: click a cube, then drag over it.':'Super Heavy: Würfel anklicken, dann darüber ziehen.', 'Undo takes back any step.':'Rückgängig nimmt jeden Schritt zurück.',
  'First pull a layer out: hold one finger on the middle cube of a side, then slide. After that tap the layer and its neighbour with two fingers.':'Ziehe zuerst eine Schicht heraus: Finger auf den mittleren Würfel einer Seite halten, dann schieben. Danach Schicht und Nachbar mit zwei Fingern antippen.',
  // messages
  '🔍 zoom':'🔍 Zoom', '⟳ roll':'⟳ Kippen', '✥ move all':'✥ Verschieben',
  'solid slices':'feste Schnitte', 'see-through (dark clear)':'durchsichtig (Dunkles klar)', 'see-through (bright clear)':'durchsichtig (Helles klar)', 'solid, rainbow colours':'fest, Regenbogenfarben', 'see-through, rainbow (dark clear)':'durchsichtig, Regenbogen (Dunkles klar)', 'see-through, rainbow (bright clear)':'durchsichtig, Regenbogen (Helles klar)',
  'Scan view: {v}':'Scan-Ansicht: {v}', 'Slice mode: drag along the cube – the scan slides through (tap the background: scan view)':'Schnittmodus: am Würfel entlang ziehen verschiebt den Scan (Hintergrund antippen: Ansicht)',
  'Loading scan':'Scan wird geladen', 'Loading scan – {mb} MB':'Scan wird geladen – {mb} MB', 'Designing the picture':'Das Bild entsteht', 'Cutting into 27 cubes':'Wird in 27 Würfel geschnitten',
  'Scan not available right now – showing pebbles instead':'Scan gerade nicht verfügbar – stattdessen Kiesel', 'That did not work – showing pebbles instead':'Das hat nicht geklappt – stattdessen Kiesel',
  'Start a new level in this mode?':'In diesem Modus neu beginnen?', 'Start a new puzzle at level {n}?':'Neues Rätsel in Level {n} beginnen?', 'Start a new puzzle?':'Neues Rätsel beginnen?', 'Start the puzzle of the day?':'Rätsel des Tages beginnen?',
  'Open the shared puzzle? The one you were playing is replaced.':'Das geteilte Rätsel öffnen? Dein laufendes wird ersetzt.',
  'Super Heavy: tap a cube, then drag over it to turn it':'Super Heavy: Würfel antippen, dann darüber ziehen zum Drehen', "Rubik's Cube: drag across the cubes to turn a layer":'Zauberwürfel: über die Würfel ziehen, um eine Schicht zu drehen', 'Normal mode':'Normaler Modus',
  'Click a cube first, then Shift + arrow moves its layer':'Erst einen Würfel anklicken, dann schiebt Umschalt + Pfeil seine Schicht',
  'A new version is ready – tap ⟳ at the bottom (or it loads after this level)':'Neue Version bereit – unten ⟳ antippen (sonst lädt sie nach diesem Level)',
  'Link copied – paste it anywhere to share':'Link kopiert – einfach irgendwo einfügen', 'Copy this link to share the game:':'Diesen Link kopieren und teilen:',
  'I solved this Cube Swap puzzle in {n} moves ({time}). Can you beat that?':'Ich habe dieses Cube-Swap-Rätsel in {n} Zügen gelöst ({time}). Schaffst du es besser?', 'Cube Swap: can you solve this puzzle?':'Cube Swap: Kannst du dieses Rätsel lösen?',
  'To beat: {n} moves':'Zu schlagen: {n} Züge', 'To beat: 1 move':'Zu schlagen: 1 Zug',
  'Solved':'Gelöst', 'Next puzzle ›':'Nächstes Rätsel ›', '{n} moves':'{n} Züge', '1 move':'1 Zug', 'fewest moves':'wenigste Züge', 'fastest time':'schnellste Zeit', ' and ':' und ', 'New record: {what}':'Neuer Rekord: {what}',
  'Puzzle of the day solved · {n} days in a row':'Rätsel des Tages gelöst · {n} Tage in Folge', 'Puzzle of the day solved · 1 day in a row':'Rätsel des Tages gelöst · 1. Tag in Folge', ' · {n} days':' · {n} Tage',
  '{k} of {n} solved':'{k} von {n} gelöst', '{name}, solved':'{name}, gelöst',
  // groups and motifs
  'Random':'Zufall', 'Stones & crystals':'Steine & Kristalle', 'Nature':'Natur', 'Built':'Gebautes', 'Moving pictures':'Bewegte Bilder', 'Math: curves & surfaces':'Mathe: Kurven & Flächen', 'Math: fractals & chaos':'Mathe: Fraktale & Chaos', 'Math in nature':'Mathe in der Natur', 'Art & Earth (real scans)':'Kunst & Erde (echte Scans)', 'Medical (real scans)':'Medizin (echte Scans)',
  'Mix':'Bunte Mischung', 'Mix: {name}':'Mischung: {name}', 'Pebbles':'Kiesel', 'Beads':'Perlen', 'Crystals':'Kristalle', 'Large crystals':'Große Kristalle', 'Space':'Weltraum', 'Planet':'Planet', 'Garden':'Garten', 'Fruit':'Obst', 'Forest':'Wald', 'Octopus':'Krake', 'Volcano & dinosaurs':'Vulkan & Dinos', 'Fish':'Fische', 'Coral reef':'Korallenriff', 'Living cell':'Lebende Zelle',
  'Lego':'Lego', 'Town':'Stadt', "Rubik's Cube":'Zauberwürfel', 'Sailing ship':'Segelschiff', 'Steam train':'Dampfzug', 'Clockwork':'Uhrwerk', 'Christmas village':'Weihnachtsdorf', 'Fun fair':'Jahrmarkt', 'Music':'Musik', 'Ancient Egypt':'Altes Ägypten', 'Farm':'Bauernhof', 'Ski mountain':'Skiberg', 'Japanese garden':'Japanischer Garten', 'Castle':'Burg', 'Voxel terrain':'Klötzchenwelt',
  'Living sea':'Lebendiges Meer', 'Marble run':'Murmelbahn', 'Moving planets':'Kreisende Planeten',
  'Minimal surface':'Minimalfläche', 'Klein bottle':'Kleinsche Flasche', 'Linked rings':'Verschlungene Ringe', 'Knots':'Knoten', "Kepler's solids":'Keplers Körper', 'Pipes':'Rohre', 'Romanesco':'Romanesco', 'Fractal tree':'Fraktalbaum', 'Strange attractor':'Seltsamer Attraktor', 'Hilbert snake':'Hilbert-Schlange',
  'Voronoi foam':'Voronoi-Schaum', 'Seashells':'Muscheln', 'Atomic orbitals':'Atomorbitale', 'Molecules':'Moleküle', 'Famous mountains':'Berühmte Berge', 'Canyons & craters':'Schluchten & Krater', 'Stanford dragon':'Stanford-Drache',
  'Brain':'Gehirn', 'Heart':'Herz', 'Skull':'Schädel', 'CT head':'CT Kopf', 'CT abdomen':'CT Bauch', 'CT body surface':'CT Körperoberfläche', 'Visible Human (colour)':'Visible Human (Farbe)', 'Visible Human':'Visible Human', 'Iguana (micro-CT)':'Leguan (Mikro-CT)', 'Iguana CT':'Leguan-CT',
  'CT slices (abdomen)':'CT-Schnitte (Bauch)', 'MRI slices (head)':'MRT-Schnitte (Kopf)', 'CT slices (head)':'CT-Schnitte (Kopf)', 'MRI slices (brain)':'MRT-Schnitte (Gehirn)', 'MRI T2 slices (head)':'MRT-T2-Schnitte (Kopf)', 'MRI head surface':'MRT Kopfoberfläche', 'MRI brain surface':'MRT Hirnoberfläche',
  'CT slices':'CT-Schnitte', 'CT head slices':'CT-Kopfschnitte', 'MRI brain slices':'MRT-Hirnschnitte', 'MRI T2 slices':'MRT-T2-Schnitte', 'MRI slices':'MRT-Schnitte',
  // facts
  'Three real mountains, measured by satellite. From top to bottom: the Matterhorn, Mount Everest and Mount Fuji.':'Drei echte Berge, vom Satelliten vermessen. Von oben nach unten: Matterhorn, Mount Everest und Fuji.',
  'Three real places, measured by satellite and laser. From top to bottom: Crater Lake, Meteor Crater and the Grand Canyon.':'Drei echte Orte, mit Satellit und Laser vermessen. Von oben nach unten: Crater Lake, Meteor Crater und Grand Canyon.',
  'One of the most famous 3D scans: Stanford University measured this figure with a laser in 1996.':'Einer der berühmtesten 3D-Scans: Die Universität Stanford hat diese Figur 1996 mit einem Laser vermessen.',
  'A skin that pulls equally in all directions, like soap film. It parts space into two mazes that never meet.':'Eine Haut, die wie ein Seifenfilm nach allen Seiten gleich zieht. Sie teilt den Raum in zwei Labyrinthe, die sich nie treffen.',
  'A bottle without inside or outside: its neck runs through its own wall. The bands around it have only one side.':'Eine Flasche ohne Innen und Außen: Ihr Hals läuft durch die eigene Wand. Die Bänder um sie herum haben nur eine Seite.',
  'Every ring of the big bundle is linked with every other one exactly once, and no two touch.':'Jeder Ring des großen Bündels ist mit jedem anderen genau einmal verschlungen, und keine zwei berühren sich.',
  'Each closed loop is a true knot: it cannot be untied without cutting the rope.':'Jede geschlossene Schlaufe ist ein echter Knoten: Ohne das Seil zu zerschneiden, geht er nicht auf.',
  'Only five solids are perfectly regular and bulge outward everywhere. Kepler nested them to explain the paths of the planets.':'Nur fünf Körper sind vollkommen regelmäßig und überall nach außen gewölbt. Kepler schachtelte sie ineinander, um die Planetenbahnen zu erklären.',
  'Every bud is a small copy of the whole head, turned on by the golden angle of 137.5°.':'Jede Knospe ist eine kleine Kopie des ganzen Kopfes, weitergedreht um den goldenen Winkel von 137,5°.',
  'One rule, used again and again: every branch splits into smaller copies of itself.':'Eine Regel, immer wieder angewandt: Jeder Ast teilt sich in kleinere Kopien seiner selbst.',
  'The path of a single point in a chaotic system. It never repeats and never leaves this shape.':'Der Weg eines einzigen Punktes in einem chaotischen System. Er wiederholt sich nie und verlässt diese Form nie.',
  'One line without crossings that visits every place in the cube.':'Eine Linie ohne Kreuzungen, die jeden Ort im Würfel besucht.',
  'Each bubble holds the space closest to its own centre. Bones and giraffe skin look much the same.':'Jede Blase füllt den Raum, der ihrer Mitte am nächsten liegt. Knochen und Giraffenfell sehen ganz ähnlich aus.',
  'One formula with a few numbers changed makes them all: a mouth that grows while it turns.':'Eine Formel mit ein paar geänderten Zahlen erzeugt sie alle: eine Öffnung, die beim Drehen wächst.',
  'Where electrons are likely to be in an atom. The two colours show the sign of the wave.':'Wo sich Elektronen im Atom wahrscheinlich aufhalten. Die zwei Farben zeigen das Vorzeichen der Welle.'
};

export function t(text, vars){
  let out = text;
  if (lang === 'de'){ if (text in DE) out = DE[text]; else missing.add(text); }
  return vars ? out.replace(/\{(\w+)\}/g, (all, k) => k in vars ? vars[k] : all) : out;
}
// the texts that already stand in the page; "🧠 Brain" is looked up without its picture
export function translatePage(root){
  if (lang !== 'de') return;
  document.documentElement.lang = 'de';
  const one = text => {
    const core = text.trim(); if (!core || !/[A-Za-z]/.test(core)) return text;
    if (core in DE) return text.replace(core, () => DE[core]);
    const m = /^([^A-Za-z]+ )(.+)$/.exec(core); if (m && m[2] in DE) return text.replace(core, () => m[1] + DE[m[2]]);
    missing.add(core); return text;
  };
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode:n => /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
  for (let n; (n = walk.nextNode());) n.nodeValue = one(n.nodeValue);
  for (const el of root.querySelectorAll('[aria-label]')) el.setAttribute('aria-label', one(el.getAttribute('aria-label')));
  for (const el of root.querySelectorAll('optgroup')) el.label = one(el.label);
}
