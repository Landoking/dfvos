// The room: procedural Minecraft-style 16x16 textures, blocky furniture, lights.
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function canvasTex(paint) {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d'); paint(g, rng(7));
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const px = (g, x, y, r, gg, b) => { g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`; g.fillRect(x, y, 1, 1); };

function planksTex(base, seed = 3) {
  return canvasTex((g) => {
    const r = rng(seed);
    for (let y = 0; y < 16; y++) {
      const board = (y / 4) | 0, shade = 0.85 + ((board * 37) % 5) * 0.045;
      for (let x = 0; x < 16; x++) {
        const n = 0.92 + r() * 0.16, edge = (y % 4 === 3) ? 0.7 : 1;
        const seam = ((x + board * 5) % 16 === 0) ? 0.75 : 1;
        px(g, x, y, base[0] * shade * n * edge * seam, base[1] * shade * n * edge * seam, base[2] * shade * n * edge * seam);
      }
    }
  });
}
function cobbleTex() {
  return canvasTex((g) => {
    const r = rng(11), seeds = [];
    for (let i = 0; i < 7; i++) seeds.push([r() * 16, r() * 16, 0.62 + r() * 0.5]);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      let d1 = 99, d2 = 99, id = 0;
      seeds.forEach((s, i) => {
        for (const ox of [-16, 0, 16]) for (const oy of [-16, 0, 16]) {
          const d = Math.hypot(x - s[0] - ox, y - s[1] - oy);
          if (d < d1) { d2 = d1; d1 = d; id = i; } else if (d < d2) d2 = d;
        }
      });
      const edge = d2 - d1 < 1.1 ? 0.55 : 1, v = (96 + seeds[id][2] * 40 + r() * 14) * edge;
      px(g, x, y, v, v, v * 1.02);
    }
  });
}
function logTex() {
  return canvasTex((g) => {
    const r = rng(5);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const stripe = (x % 4 === 0) ? 0.78 : 1, n = 0.9 + r() * 0.2;
      px(g, x, y, 80 * stripe * n, 58 * stripe * n, 36 * stripe * n);
    }
  });
}
function doorTex() {
  return canvasTex((g) => {
    const r = rng(9);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const frame = (x < 2 || x > 13 || y < 2 || y > 13), n = 0.9 + r() * 0.2;
      const v = frame ? 0.78 : 1, plank = (x % 5 === 2) ? 0.82 : 1;
      px(g, x, y, 170 * v * plank * n, 124 * v * plank * n, 70 * v * plank * n);
    }
    for (const [x, y] of [[13, 3], [13, 12]]) px(g, x, y, 40, 40, 44);
  });
}
function rugTex() {
  return canvasTex((g) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const e = (x < 2 || x > 13 || y < 2 || y > 13) ? 1 : 0, n = 0.93 + ((x * 7 + y * 13) % 5) * 0.03;
      e ? px(g, x, y, 150 * n, 118 * n, 40 * n) : px(g, x, y, 150 * n, 32 * n, 32 * n);
    }
  });
}

const rep = (tex, rx, ry) => { const t = tex.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; };
const lam = (map, extra = {}) => new THREE.MeshLambertMaterial({ map, ...extra });

export function buildRoom(scene) {
  const T = {
    plank: planksTex([181, 144, 90]), dark: planksTex([105, 78, 48], 8),
    cobble: cobbleTex(), log: logTex(), door: doorTex(), rug: rugTex(),
  };
  const W = 10, D = 9, H = 3.6;
  const root = new THREE.Group(); scene.add(root);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = false, recv = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = cast; m.receiveShadow = recv; root.add(m); return m;
  };
  const box = (w, h, d, mat, x, y, z, cast = true) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, 0, 0, 0, cast, true);

  // floor, ceiling, walls (planes facing inward)
  add(new THREE.PlaneGeometry(W, D), lam(rep(T.dark, W, D)), 0, 0, 0, -Math.PI / 2);
  add(new THREE.PlaneGeometry(W, D), lam(rep(T.dark, W / 2, D / 2)), 0, H, 0, Math.PI / 2);
  const wallMat = (w, h) => lam(rep(T.cobble, w, h));
  add(new THREE.PlaneGeometry(D, H), wallMat(D, H), W / 2, H / 2, 0, 0, -Math.PI / 2);          // +x wall
  add(new THREE.PlaneGeometry(D, H), wallMat(D, H), -W / 2, H / 2, 0, 0, Math.PI / 2);          // -x wall
  add(new THREE.PlaneGeometry(W, H), wallMat(W, H), 0, H / 2, D / 2, 0, Math.PI);              // +z wall
  // -z wall with a door opening at x 2..3, y 0..2
  add(new THREE.PlaneGeometry(7, H), wallMat(7, H), -1.5, H / 2, -D / 2);
  add(new THREE.PlaneGeometry(2, H), wallMat(2, H), 4, H / 2, -D / 2);
  add(new THREE.PlaneGeometry(1, H - 2), wallMat(1, H - 2), 2.5, 2 + (H - 2) / 2, -D / 2);
  // door frame posts (logs) + outside darkness
  const logM = lam(T.log);
  box(0.16, 2.1, 0.5, logM, 1.92, 1.05, -D / 2 - 0.2, false); box(0.16, 2.1, 0.5, logM, 3.08, 1.05, -D / 2 - 0.2, false);
  box(1.3, 0.16, 0.5, logM, 2.5, 2.08, -D / 2 - 0.2, false);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.045, 0.09) }));
  outside.position.set(2.5, 2, -D / 2 - 2.2); root.add(outside);
  // ceiling beams
  for (const z of [-3, 0, 3]) box(W, 0.3, 0.3, logM, 0, H - 0.15, z, false);
  // rug
  add(new THREE.BoxGeometry(3.4, 0.02, 3.2), lam(rep(T.rug, 3.4, 3.2)), 0, 0.011, 0, 0, 0, 0, false, true);

  // table
  const tableMat = lam(T.plank);
  const table = new THREE.Group(); root.add(table);
  const tb = (w, h, d, x, y, z, mat = tableMat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; table.add(m); return m; };
  tb(1.6, 0.1, 1.0, 0, 0.85, 0, lam(rep(T.plank, 1.6, 1)));
  for (const sx of [-0.7, 0.7]) for (const sz of [-0.4, 0.4]) tb(0.12, 0.8, 0.12, sx, 0.4, sz, logM);
  // mugs and a plate
  const mugM = lam(T.dark);
  tb(0.14, 0.16, 0.14, -0.5, 0.98, -0.15, mugM); tb(0.14, 0.16, 0.14, 0.45, 0.98, 0.2, mugM);
  tb(0.3, 0.02, 0.3, 0.1, 0.91, 0.25, lam(T.cobble));
  // hanging-style lantern on the table (emissive core + iron frame)
  const lantern = new THREE.Group(); lantern.position.set(0, 0.9, 0); root.add(lantern);
  const ironM = new THREE.MeshLambertMaterial({ color: 0x2a2a2e });
  const core = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.78, 0.35) });
  const lb = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); lantern.add(q); return q; };
  lb(0.2, 0.04, 0.2, 0, 0.02, 0, ironM); lb(0.2, 0.04, 0.2, 0, 0.3, 0, ironM); lb(0.1, 0.03, 0.1, 0, 0.33, 0, ironM);
  lb(0.12, 0.2, 0.12, 0, 0.16, 0, core);
  for (const [x, z] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) lb(0.025, 0.26, 0.025, x, 0.17, z, ironM);

  // chair builder: local frame has the back-legs line at z=0, seat toward +z
  const chairMat = lam(T.dark);
  const makeChair = () => {
    const g = new THREE.Group();
    const cb = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), chairMat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); };
    cb(0.6, 0.08, 0.6, 0, 0.41, 0.3);
    for (const x of [-0.26, 0.26]) for (const z of [0.04, 0.56]) cb(0.08, 0.37, 0.08, x, 0.185, z);
    cb(0.6, 0.62, 0.08, 0, 0.8, 0.04);
    return g;
  };

  // furniture around the walls
  const shelfM = lam(T.plank);
  const shelf = new THREE.Group(); shelf.position.set(-W / 2 + 0.3, 0, -1.2); root.add(shelf);
  const sb = (w, h, d, x, y, z, m = shelfM) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; shelf.add(q); return q; };
  sb(0.5, 2.0, 2.0, 0, 1.0, 0, lam(rep(T.plank, 2, 2)));
  const r = rng(21), bookCols = [0x7a2020, 0x24527a, 0x2f6b2f, 0x8a6a22, 0x5a2f6b, 0x3b3b3b];
  for (const y of [0.45, 1.05, 1.65]) for (let i = 0; i < 8; i++) {
    const bm = new THREE.MeshLambertMaterial({ color: bookCols[(r() * bookCols.length) | 0] });
    sb(0.2, 0.4, 0.2, 0.18, y, -0.85 + i * 0.24, bm);
  }
  // barrel + chest
  const barrel = new THREE.Group(); barrel.position.set(W / 2 - 0.5, 0, 2.4); root.add(barrel);
  { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.7), lam(T.plank)); m.position.y = 0.45; m.castShadow = m.receiveShadow = true; barrel.add(m);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.58), lam(T.log)); lid.position.y = 0.92; barrel.add(lid); }
  { const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.6), lam(T.log)); m.position.set(W / 2 - 0.5, 0.3, 1.2); m.castShadow = m.receiveShadow = true; root.add(m); }
  // window on +x wall (night sky glow)
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.16, 0.34) }));
  win.position.set(W / 2 - 0.01, 1.9, -1.0); win.rotation.y = -Math.PI / 2; root.add(win);
  for (const [w, h, y, z] of [[0.08, 1.4, 1.9, -1.0], [0.08, 1.4, 1.9, -1.8], [0.08, 1.4, 1.9, -0.2]]) box(0.1, h, w, logM, W / 2 - 0.05, y, z, false);
  box(0.1, 0.08, 1.7, logM, W / 2 - 0.05, 1.9, -1.0, false); box(0.1, 0.08, 1.7, logM, W / 2 - 0.05, 2.52, -1.0, false); box(0.1, 0.08, 1.7, logM, W / 2 - 0.05, 1.28, -1.0, false);

  // door slab (pivot group stays at the door centre so shaking is simple)
  const door = new THREE.Group(); door.position.set(2.5, 0, -D / 2 + 0.06); root.add(door);
  { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.12), lam(T.door)); m.position.y = 1; m.castShadow = true; m.receiveShadow = true; door.add(m); }

  // lights
  const hemi = new THREE.HemisphereLight(0x7a82a0, 0x4a3626, 2.8); scene.add(hemi);
  const fill = new THREE.DirectionalLight(0x9fb0e0, 1.6); fill.position.set(3, 5, 4); scene.add(fill);
  const lampLight = new THREE.PointLight(0xffa24a, 8, 0, 2); lampLight.position.set(0, 1.95, 0);
  lampLight.castShadow = true; lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.002; lampLight.shadow.normalBias = 0.02; lampLight.shadow.camera.near = 0.2; lampLight.shadow.camera.far = 14;
  scene.add(lampLight);
  const torches = [];
  const torchAt = (x, y, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; root.add(g);
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), logM); stick.position.y = 0; stick.rotation.x = 0.0; g.add(stick);
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.62, 0.2) })); flame.position.y = 0.3; g.add(flame);
    const l = new THREE.PointLight(0xff8a30, 4.5, 0, 2); l.position.set(0, 0.5, 0.12); g.add(l);
    torches.push({ l, base: 4.5, flame });
  };
  torchAt(-3, 2.1, D / 2 - 0.1, Math.PI); torchAt(3.5, 2.1, D / 2 - 0.1, Math.PI); torchAt(-W / 2 + 0.1, 2.1, 1.8, Math.PI / 2); torchAt(0.0, 2.1, -D / 2 + 0.1, 0);
  const fightLight = new THREE.PointLight(0xffc890, 3.2, 0, 2); fightLight.position.set(-1.0, 2.7, 1.6); scene.add(fightLight);
  const doorLight =new THREE.PointLight(0x5a7cff, 0, 0, 2); doorLight.position.set(2.5, 1.5, -D / 2 - 0.8); scene.add(doorLight);

  return { root, door, lantern, lampLight, torches, doorLight, hemi, makeChair, outside, W, D, H, T };
}
