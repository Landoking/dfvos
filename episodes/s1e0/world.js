// The room: Pixel Perfection textures (assets/textures, CC BY-SA 4.0 by XSSheep), blocky furniture, lights.
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function loadTex(url) {
  const t = new THREE.TextureLoader().load(url);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Box whose UVs are scaled to its size, so one 16px texture tile = one block (true Minecraft texel density).
// mats: one material, or six in three.js face order [+x, -x, +y, -y, +z, -z].
function blockBox(w, h, d, mats) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].forEach(([a, b], f) => {
    for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, uv.getX(f * 4 + i) * a, uv.getY(f * 4 + i) * b);
  });
  return new THREE.Mesh(g, mats);
}
function tiledPlane(w, h) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return g;
}

const lam = (map, extra = {}) => new THREE.MeshLambertMaterial({ map, ...extra });

export function buildRoom(scene, texBase = new URL('../../assets/textures/', import.meta.url).href) {
  const tx = (n) => loadTex(`${texBase}${n}.png`);
  const wood = tx('default_wood'), cobble = tx('default_cobble'), logSide = tx('default_tree'), logTop = tx('default_tree_top');
  const brick = tx('default_stone_brick'), shelfTex = tx('default_bookshelf'), wool = tx('wool_red');
  const doorTop = tx('door_top'), doorBot = tx('door_bottom'), torchTex = tx('default_torch_on_floor');
  const T = { wood, cobble, logSide, logTop };

  const plankM = lam(wood), darkM = lam(wood, { color: 0x8c6a48 }), cobbleM = lam(cobble), brickM = lam(brick);
  const logM = lam(logSide), logEnd = lam(logTop);
  const logMats = [logM, logM, logEnd, logEnd, logM, logM]; // log standing on y
  const logX = [logEnd, logEnd, logM, logM, logM, logM];    // log lying along x
  const logZ = [logM, logM, logM, logM, logEnd, logEnd];    // log lying along z
  const W = 10, D = 9, H = 3.6;
  const root = new THREE.Group(); scene.add(root);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = false, recv = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = cast; m.receiveShadow = recv; root.add(m); return m;
  };
  const box = (w, h, d, mat, x, y, z, cast = true) => { const m = blockBox(w, h, d, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };

  // floor, ceiling, walls (planes facing inward, one tile = one block)
  add(tiledPlane(W, D), darkM, 0, 0, 0, -Math.PI / 2);
  add(tiledPlane(W, D), darkM, 0, H, 0, Math.PI / 2);
  const wall = (w, h) => tiledPlane(w, h);
  add(wall(D, H), cobbleM, W / 2, H / 2, 0, 0, -Math.PI / 2);          // +x wall
  add(wall(D, H), cobbleM, -W / 2, H / 2, 0, 0, Math.PI / 2);          // -x wall
  add(wall(W, H), cobbleM, 0, H / 2, D / 2, 0, Math.PI);               // +z wall
  // -z wall with a door opening at x 2..3, y 0..2
  add(wall(7, H), cobbleM, -1.5, H / 2, -D / 2);
  add(wall(2, H), cobbleM, 4, H / 2, -D / 2);
  add(wall(1, H - 2), cobbleM, 2.5, 2 + (H - 2) / 2, -D / 2);
  // stone-brick wainscot band along the +z wall for variety
  add(tiledPlane(W, 0.5), brickM, 0, 0.25, D / 2 - 0.005, 0, Math.PI);
  // door frame posts (logs) + outside darkness
  box(0.16, 2.1, 0.5, logMats, 1.92, 1.05, -D / 2 - 0.2, false); box(0.16, 2.1, 0.5, logMats, 3.08, 1.05, -D / 2 - 0.2, false);
  box(1.3, 0.16, 0.5, logX, 2.5, 2.08, -D / 2 - 0.2, false);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.045, 0.09) }));
  outside.position.set(2.5, 2, -D / 2 - 2.2); root.add(outside);
  // ceiling beams
  for (const z of [-3, 0, 3]) box(W, 0.3, 0.3, logX, 0, H - 0.15, z, false);
  // rug (red wool)
  { const m = blockBox(3.4, 0.02, 3.2, lam(wool)); m.position.set(0, 0.011, 0); m.receiveShadow = true; root.add(m); }

  // table: plank top, log legs
  const table = new THREE.Group(); root.add(table);
  const tb = (w, h, d, x, y, z, mat = plankM) => { const m = blockBox(w, h, d, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; table.add(m); return m; };
  tb(1.6, 0.1, 1.0, 0, 0.85, 0);
  for (const sx of [-0.7, 0.7]) for (const sz of [-0.4, 0.4]) tb(0.12, 0.8, 0.12, sx, 0.4, sz, logMats);
  // mugs and a plate
  tb(0.14, 0.16, 0.14, -0.5, 0.98, -0.15, darkM); tb(0.14, 0.16, 0.14, 0.45, 0.98, 0.2, darkM);
  tb(0.3, 0.02, 0.3, 0.1, 0.91, 0.25, brickM);
  // hanging-style lantern on the table (emissive core + iron frame)
  const lantern = new THREE.Group(); lantern.position.set(0, 0.9, 0); root.add(lantern);
  const ironM = new THREE.MeshLambertMaterial({ color: 0x2a2a2e });
  const core = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.78, 0.35) });
  const lb = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); lantern.add(q); return q; };
  lb(0.2, 0.04, 0.2, 0, 0.02, 0, ironM); lb(0.2, 0.04, 0.2, 0, 0.3, 0, ironM); lb(0.1, 0.03, 0.1, 0, 0.33, 0, ironM);
  lb(0.12, 0.2, 0.12, 0, 0.16, 0, core);
  for (const [x, z] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) lb(0.025, 0.26, 0.025, x, 0.17, z, ironM);

  // chair builder: local frame has the back-legs line at z=0, seat toward +z
  const makeChair = () => {
    const g = new THREE.Group();
    const cb = (w, h, d, x, y, z) => { const m = blockBox(w, h, d, darkM); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); };
    cb(0.6, 0.08, 0.6, 0, 0.41, 0.3);
    for (const x of [-0.26, 0.26]) for (const z of [0.04, 0.56]) cb(0.08, 0.37, 0.08, x, 0.185, z);
    cb(0.6, 0.62, 0.08, 0, 0.8, 0.04);
    return g;
  };

  // bookshelf block against the -x wall (bookshelf faces on the sides, planks top and bottom)
  const shelfM = lam(shelfTex);
  const shelf = blockBox(0.5, 2.0, 2.0, [shelfM, shelfM, plankM, plankM, shelfM, shelfM]);
  shelf.position.set(-W / 2 + 0.3, 1.0, -1.2); shelf.castShadow = shelf.receiveShadow = true; root.add(shelf);
  // barrel (planks + log lid) + chest-like log crate
  { const m = blockBox(0.7, 0.9, 0.7, plankM); m.position.set(W / 2 - 0.5, 0.45, 2.4); m.castShadow = m.receiveShadow = true; root.add(m);
    const lid = blockBox(0.58, 0.04, 0.58, logEnd); lid.position.set(W / 2 - 0.5, 0.92, 2.4); root.add(lid); }
  { const m = blockBox(1.0, 0.6, 0.6, logZ); m.position.set(W / 2 - 0.5, 0.3, 1.2); m.castShadow = m.receiveShadow = true; root.add(m); }
  // window on +x wall (night sky glow)
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.16, 0.34) }));
  win.position.set(W / 2 - 0.01, 1.9, -1.0); win.rotation.y = -Math.PI / 2; root.add(win);
  for (const [w, h, y, z] of [[0.08, 1.4, 1.9, -1.0], [0.08, 1.4, 1.9, -1.8], [0.08, 1.4, 1.9, -0.2]]) box(0.1, h, w, logMats, W / 2 - 0.05, y, z, false);
  box(0.1, 0.08, 1.7, logZ, W / 2 - 0.05, 1.9, -1.0, false); box(0.1, 0.08, 1.7, logZ, W / 2 - 0.05, 2.52, -1.0, false); box(0.1, 0.08, 1.7, logZ, W / 2 - 0.05, 1.28, -1.0, false);

  // door slab: two stacked block tiles (bottom, top with its window), pivot group at the door centre so shaking is simple
  const door = new THREE.Group(); door.position.set(2.5, 0, -D / 2 + 0.06); root.add(door);
  {
    const edge = lam(wood, { color: 0xb09070 });
    const dm = (map) => lam(map, { alphaTest: 0.5, side: THREE.DoubleSide });
    for (const [map, y] of [[doorBot, 0.5], [doorTop, 1.5]]) {
      const m = blockBox(1, 1, 0.12, [edge, edge, edge, edge, dm(map), dm(map)]); m.position.y = y; m.castShadow = true; m.receiveShadow = true; door.add(m);
    }
  }

  // lights
  const hemi = new THREE.HemisphereLight(0x7a82a0, 0x4a3626, 2.8); scene.add(hemi);
  const fill = new THREE.DirectionalLight(0x9fb0e0, 1.6); fill.position.set(3, 5, 4); scene.add(fill);
  const lampLight = new THREE.PointLight(0xffa24a, 8, 0, 2); lampLight.position.set(0, 1.95, 0);
  lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.002; lampLight.shadow.normalBias = 0.02; lampLight.shadow.camera.near = 0.2; lampLight.shadow.camera.far = 14;
  scene.add(lampLight);
  const torches = [];
  const torchMat = new THREE.MeshBasicMaterial({ map: torchTex, alphaTest: 0.5, side: THREE.DoubleSide, fog: false });
  const torchAt = (x, y, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; root.add(g);
    // Minecraft-style torch: the texture on two crossed quads (bottom of the sprite sits at the stick's foot)
    for (const a of [Math.PI / 4, -Math.PI / 4]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), torchMat); q.position.y = 0.125; q.rotation.y = a; g.add(q); }
    const l = new THREE.PointLight(0xff8a30, 4.5, 0, 2); l.position.set(0, 0.5, 0.12); g.add(l);
    torches.push({ l, base: 4.5 });
  };
  torchAt(-3, 2.1, D / 2 - 0.1, Math.PI); torchAt(3.5, 2.1, D / 2 - 0.1, Math.PI); torchAt(-W / 2 + 0.1, 2.1, 1.8, Math.PI / 2); torchAt(0.0, 2.1, -D / 2 + 0.1, 0);
  const fightLight = new THREE.PointLight(0xffc890, 3.2, 0, 2); fightLight.position.set(-1.0, 2.7, 1.6); scene.add(fightLight);
  const doorLight = new THREE.PointLight(0x5a7cff, 0, 0, 2); doorLight.position.set(2.5, 1.5, -D / 2 - 0.8); scene.add(doorLight);

  return { root, door, lantern, lampLight, torches, doorLight, hemi, makeChair, outside, W, D, H, T };
}
