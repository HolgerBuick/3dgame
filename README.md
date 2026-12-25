# Cube Swap

A transparent 3×3×3 cube puzzle in HTML + JavaScript (Three.js, bundled in `vendor/`), for phone, tablet and desktop.

**Play:** https://holgerbuick.github.io/cube-swap/

## Install ("download") and share
- **Android / Chrome / Edge:** tap **⬇ Install** at the top (or browser menu → *Install app*). The game then has its own icon and works offline.
- **iPhone / iPad:** in Safari tap *Share* → *Add to Home Screen* (the **⬇ Install** button explains this).
- **Share:** the **Share** button opens the phone's share menu with a link and a picture of the cube (on computers the link is copied).

## Play
- On the first start an interactive tour shows every gesture with animated fingers and waits until you have tried it. Open ☰ → *How to play* to see it again (with a mouse the tour shows the mouse controls).
- 1 finger: rotate · tap two cubes: swap them.
- Hold 1 finger on the middle cube of a side (outer layer) or of an edge (middle layer) until the layer shimmers (it has come loose); where only two layers are left together, every cube holds its own layer. A finger on the seam between two cubes holds the layers on both sides. Then slide: the layer follows the finger in any direction and clicks in where it fits. Moving at once turns the cube as usual.
- 2 fingers anywhere: pinch = zoom · twist = roll · slide together = move, all at the same time.
- Quick 2-finger tap on two separated parts: join them · double-tap beside: pack together.
- Icons top left: ↩ undo (takes back any action), 💡 hint (shows wrong pieces and, with a piece selected, where it belongs), ▢ glass on/off, and the pattern picker. ☰ top right: share, how to play, install. The preview (top right) shows the finished picture; tap it to hide it, tap the grey area to show it again.
- **Small cube 2×2×2** (☰ → Ways to play): the same pictures in 8 pieces, for a quick round or for children. It works with every mode; records are kept apart, the puzzle of the day is always 3×3×3. A shared link carries the size.
- **Super Heavy mode** (☰ menu): every little cube can also be turned inside itself, and some start turned the wrong way. Tap a cube, then drag over it: it turns by quarter turns and clicks into place. A drag that starts on the selected cube turns it (start anywhere else to turn the whole view). The ⟳ button shows which cubes are still turned wrong. Solved = right place *and* right orientation.
- **Rubik's Cube mode** (☰ menu): the cube starts scrambled by layer turns, and only whole layers can be turned (drag across the cubes; start beside the cube to turn the view). Pieces carry their orientation, so the picture must be right in place *and* orientation. In both special modes the glass is kept on while a help is active.
- Level is set manually in the menu (stepper + "New puzzle"); a solved puzzle stays playable and can be scrambled again.
- Super Heavy: the touched point follows the finger like on a ball (circular finger paths keep turning the cube, a change of direction switches the axis).
- Motif picker: folders that unfold (categories). Slice mode (only for the CT/MRI scan motifs, done live in the shader): the layers button toggles it, then a drag along the cube surface slides the scan through the cube. "Reset slice" is in the menu.
- Slice motifs (CT / MRI): every cell is a box whose faces show the real scan slices (3D texture, `tools/volume_to_grid.py` + `.github/workflows/scan-to-volume.yml`).
- Motifs: real landscapes (Matterhorn, Everest, Fuji; Crater Lake, Meteor Crater, Grand Canyon: Terrain Tiles on AWS, tools/heights.py, js/relief.js), the Stanford dragon (laser scan, Stanford 3D Scanning Repository), brain, skull and heart (Wikimedia Commons scans), CT abdomen, CT head and CT body surface, real colour photographs of the Visible Human and a micro-CT of an iguana (extracted from real CT volumes), and generated ones: pebbles, beads, crystals, large crystals, planet, forest, fish, town, and mathematical ones: 3D Hilbert curve (as a snake), knots and a classic 3x3x3 Rubik's Cube; plus connected scenes that run through the whole cube (js/scenes.js, js/scenes2.js): a garden with vegetables below the soil, fruit with visible flesh at the cuts, a Christmas village, a fun fair, musical instruments, Ancient Egypt, a farm, minimal surfaces, strange attractors, the Hopf fibration, a fractal tree, Kepler's nested solids, Voronoi foam, romanesco, seashells, a Klein bottle with Moebius bands, atomic orbitals, forest in four seasons, fish shoals, town, castle with a dragon, quartz crystals, space, octopus, sailing ship, steam train, clockwork, a Lego town, molecules, a coral reef, a block world, pipe works, a ski mountain with an ice cave, a Japanese garden, a living cell and a volcano island with dinosaurs. Moving pictures (js/living.js, js/live.js): a living sea, a marble run and moving planets; every small cube is a window into the moving scene, so what leaves one piece appears in the piece that belongs next to it. For the scan slice motifs the menu offers three views: solid slices, see-through with dark tissue clear, or see-through with bright tissue clear (a small ray-marching shader per cube). A tap on the background (outside the cubes) cycles the views (also with rainbow colours). Scan grids are 160³ (visible human: 128³ colour).

## Puzzles, records, language
- **Share** sends a link to the very same puzzle (`?p=motif.level.mode.seed.mix`, js/puzzle.js). ☰ → *Puzzle of the day* is the same for everybody on one date.
- ☰ → *Album*: every motif solved, its best stars and a sentence about it (js/album.js, js/facts.js), plus achievements. A new motif needs a sentence there.
- ☰ → *Puzzle from my photo* (js/photo.js): the picture is split by brightness into three planes. It stays on the device; such a puzzle cannot be shared by link.
- ☰ → *Ways to play* and *Settings* are folders in the menu.
- ☰ → *Duel for two*: take turns on one device; a swap that brings cubes home scores them and the player goes again. *Relax*: calm generated music, no clock or stars.
- After solving: stars (normal mode: 3 = no swap more than needed), time, new records and the days in a row for the daily puzzle.
- English and German (js/i18n.js): follows the device, switch in ☰. A new text needs an entry there; `node tools/test.js` reports missing ones.

## Files
- `index.html` + `style.css` – game logic and input · `js/tour.js` (tutorial), `js/albumui.js` (album), `js/pwa.js` (offline, update, install), `js/volume.js` (CT/MRI shader) · `js/motifs.js` – motif generators (pebbles, Lego, plants …) · `js/consts.js` – shared sizes · `sw.js` + `manifest.webmanifest` + `icons/` – installable offline app
- `models/brain.bin` – reduced brain model · `tools/reduce_model.py` + `.github/workflows/reduce-model.yml` – reduce big STL models · `tools/volume_to_stl.py` + `.github/workflows/scan-to-model.yml` – turn CT/MRI volumes (NIfTI/DICOM) into models

Run locally: `python3 -m http.server` and open http://localhost:8000 · Test: `node tools/test.js` (needs Playwright)

## Drawing and offline storage

- The picture is only drawn when something changes. While things move the resolution drops automatically if the device is slow; at rest the picture is drawn once more in full resolution (and the see-through scans with more samples).
- `sw.js` keeps the program (`cube-swap-v…`) and the scans (`cube-swap-scans-…`) in separate caches, so an update does not download about 40 MB of scans again. The installed app fetches all scans by itself; in the browser they are kept as they are played, or all at once with ☰ → *Save all pictures for offline*. When a file in `models/` is **replaced**, raise the number in `SCANS`; new files only need an entry in `MODELS`.

## Working out the pictures

- `js/genworker.js` runs the generators (`js/generate.js`) and the cutting of scanned surfaces (`js/scanmesh.js`) in a background thread. The page keeps the old puzzle until the new one is ready and shows a message with the progress; browsers without module workers do the same work on the page.
- While you play, the next puzzle is prepared in advance (not on devices with little memory or with data saving switched on).
- Because of the background thread the files in `js/` import three.js by its path, not through the import map.

## Mouse and keyboard

Right-drag (or Shift + drag) on a cube pulls the layer of that side out; holding 2 or 1 takes only the row or the cube, a right-click puts the part back. Shift + arrow keys move the layer of the selected cube. Arrow keys turn, Q/E roll, +/- zoom, space packs, Z undoes, ? shows the whole list.

The pictures in the motif list are one file, `icons/motifs.webp`, in the order of `MOTIFS`. After adding a motif: serve the folder on port 8123, run `node thumbs.js 0 1` and `python3 sprite.py` (both in `tools/`).
