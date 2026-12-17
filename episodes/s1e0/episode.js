// Test episode: S1E0. A pure function of time: render(t) draws any moment of the episode.
import * as THREE from 'three';
import { loadSkin, makePlayer } from './rig.js';
import { buildRoom, rng } from './world.js';

export const DURATION = 35;
const PI = Math.PI, H2 = PI / 2;

// ---------- easing + keyframe tracks ----------
const EASE = {
  lin: (x) => x, in: (x) => x * x * x, out: (x) => 1 - (1 - x) ** 3, io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2),
  snap: (x) => 1 - (1 - x) ** 5, back: (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2, hold: () => 0, in2: (x) => x * x,
};
class Tr {
  constructor() { this.c = {}; }
  k(ch, t, v, e = 'io') { (this.c[ch] ??= []).push({ t, v, e }); this.c[ch].sort((a, b) => a.t - b.t); return this; }
  p(t, pose, e = 'io') { for (const ch in pose) this.k(ch, t, pose[ch], e); return this; }
  g(ch, t) {
    const a = this.c[ch]; if (!a) return 0;
    if (t <= a[0].t) return a[0].v;
    for (let i = 1; i < a.length; i++) {
      if (t <= a[i].t) { const p = a[i - 1], n = a[i], u = (t - p.t) / (n.t - p.t); return p.v + (n.v - p.v) * EASE[n.e](u); }
    }
    return a[a.length - 1].v;
  }
}

const pulse = (t, t0, k = 9, dur = 0.6) => { const d = t - t0; return d < 0 || d > dur ? 0 : Math.exp(-d * k); };

// ---------- timeline constants ----------
const T = {
  knock: [9.7, 10.6, 11.5, 12.15, 12.7], burst: 13.0, leap: 14.15, impact: 14.55, floorHit: 15.45, detachH: 15.9,
  vault: 15.1, tackle: 16.4, punches: [17.0, 17.4, 17.8, 18.2, 18.6, 19.0], die: 19.4, poof: 20.25,
};

export function createEpisode(canvas, { skinBase = '../../assets/skins/' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b0907, 0.035);
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.05, 60);

  const room = buildRoom(scene);

  // ---------- characters ----------
  const mkChar = (file, opts = {}) => {
    const rig = makePlayer(loadSkin(skinBase + file));
    const ch = { rig, tr: new Tr(), parent: scene, localParent: scene, detach: undefined, vis: [-1, 1e9], armSwing: 0.6, walkF: 10, ...opts };
    scene.add(rig.heading);
    return ch;
  };
  const L = mkChar('linearcy.png'), Hd = mkChar('holden.png'), Z = mkChar('zombie.png', { armSwing: 0.08, walkF: 11, vis: [12.9, T.poof], straightArms: true });
  for (const m of Z.rig.mats) m.color.setScalar(2.2); // the zombie skin is very dark

  // chairs
  const chairL = new THREE.Group(); chairL.position.set(0, 0, -1.25); const cl = room.makeChair(); chairL.add(cl); scene.add(chairL);
  const chairHouter = new THREE.Group(); chairHouter.position.set(0, 0, 1.25); chairHouter.rotation.y = PI; scene.add(chairHouter);
  const chairHtilt = new THREE.Group(); chairHouter.add(chairHtilt); chairHtilt.add(room.makeChair());
  Hd.localParent = chairHtilt; chairHtilt.add(Hd.rig.heading); Hd.detach = T.detachH;

  const seated = { py: 0.575, llx: H2, lrx: H2, llz: 0.07, lrz: 0.07, alx: 1.1, arx: 1.1, alz: 0.1, arz: 0.1, br: 1 };

  // --- Linearcy ---
  {
    const t = L.tr; t.p(0, { px: 0, pz: -1.05, ry: 0, ...seated, talk: 0 });
    // calm: talking, a gesture, a laugh
    t.k('talk', 0.5, 0).k('talk', 0.8, 1, 'out').k('talk', 3.4, 1, 'lin').k('talk', 3.8, 0, 'io');
    t.k('talk', 6.2, 0).k('talk', 6.5, 1, 'out').k('talk', 8.3, 1, 'lin').k('talk', 8.7, 0);
    t.k('arx', 1.8, 1.1).k('arx', 2.3, 2.1, 'out').k('arx', 3.2, 2.0, 'lin').k('arx', 3.7, 1.1, 'io');
    t.k('hx', 4.4, 0).k('hx', 4.7, 0.18).k('hx', 5.2, 0);
    // knock: glance, then twist to look at the door
    t.k('hy', 9.6, 0).k('hy', 9.95, 0.55, 'out').k('ty', 9.9, 0).k('ty', 10.7, 1.15, 'io').k('hy', 10.7, 0.75, 'io');
    t.k('hy', 12.9, 0.75).k('hy', 13.4, 0.2).k('ty', 12.9, 1.15).k('ty', 13.6, 0.8, 'io').k('ty', 14.25, 0.15, 'io');
    t.k('alx', 12.9, 1.1).k('alx', 13.2, 1.7, 'out').k('arx', 12.9, 1.1).k('arx', 13.2, 1.7, 'out');
    t.k('tx', 12.9, 0).k('tx', 13.3, -0.18, 'out').k('tx', 14.1, -0.05);
    // stand up, crouch, side vault over the table (hands planted, hips arc, legs swing out to +x), weighted landing, tackle.
    // lc=1 from here on: leg angles (llx/lrx) are absolute (not carried by the hip pitch rx); kl/kr are the knee bends.
    t.k('lc', 14.0, 0).k('lc', 14.1, 1).k('kl', 14.0, 1.45).k('kr', 14.0, 1.45);
    t.p(14.5, { py: 0.575, pz: -1.05, llx: H2, lrx: H2, kl: 1.45, kr: 1.45, tx: 0, alx: 1.7, arx: 1.7, alz: 0.1, arz: 0.1, rx: 0, br: 1 });
    t.p(14.85, { py: 0.5, pz: -1.12, llx: 1.05, lrx: 1.05, kl: 1.9, kr: 1.9, llz: 0.08, lrz: 0.08, rx: 0.25, tx: 0.2, alx: -0.9, arx: -0.9, alz: 0.15, arz: 0.15, ty: 0, hy: 0, hx: 0 }, 'io'); // crouch, arms swung back
    t.p(15.05, { py: 0.95, pz: -0.95, llx: 0.3, lrx: 0.1, kl: 0.5, kr: 0.6, llz: 0.1, lrz: 0.1, rx: 0.75, tx: 0.1, alx: 1.8, arx: 1.8 }, 'out'); // spring up
    t.p(15.22, { py: 1.12, pz: -0.85, px: 0.0, llx: -0.3, lrx: -0.4, kl: 0.9, kr: 1.0, rx: 1.0, tx: 0, ty: 0, alx: 2.4, arx: 2.4 }, 'io'); // hands reach the table
    t.p(15.4, { py: 1.42, pz: -0.5, px: 0.1, llx: -0.45, lrx: -0.55, kl: 1.2, kr: 1.3, llz: 1.05, lrz: -1.0, rx: 1.35, rz: 0.4, ty: 0.35, alx: 2.4, arx: 2.4 }, 'out'); // apex: hips arc over the hands, legs swing out sideways
    t.p(15.56, { py: 1.3, pz: -0.05, px: 0.15, llx: -0.2, lrx: -0.3, kl: 1.2, kr: 1.3, llz: 0.9, lrz: -0.8, rx: 1.45, rz: 0.3, ty: 0.25, alx: 2.4, arx: 2.4 }, 'io');
    t.p(15.72, { py: 1.12, pz: 0.88, px: 0.0, llx: 0.4, lrx: 0.6, kl: 1.1, kr: 1.0, llz: 0.15, lrz: 0.05, rx: 0.75, rz: 0.0, ty: 0, alx: 1.4, arx: 1.4 }, 'in2'); // push off, legs come down
    t.p(15.9, { py: 0.52, pz: 0.98, px: -0.1, llx: 1.0, lrx: 0.75, kl: 1.9, kr: 1.7, llz: 0.1, lrz: 0.1, rx: 0.85, ry: -0.2, tx: 0.1, alx: 0.7, arx: 0.7 }, 'in2'); // weighted landing: deep crouch
    t.p(16.12, { py: 0.74, pz: 1.15, px: -0.3, llx: -0.2, lrx: 0.5, kl: 0.5, kr: 0.8, rx: 1.0, ry: -0.5, alx: 1.9, arx: 1.9 }, 'out'); // drives off the landing
    // tackle: dive at the zombie, ends kneeling on top of it
    t.p(16.4, { py: 0.85, pz: 1.4, px: -0.7, rx: 1.2, ry: -0.9, llx: -1.7, lrx: -1.4, kl: 0.3, kr: 0.6, alx: 1.9, arx: 1.9 }, 'in2');
    t.p(16.85, { py: 0.5, pz: 1.97, px: -1.8, rx: 1.05, ry: -H2, llx: 0.05, lrx: 0.05, kl: 1.5, kr: 1.5, llz: 0.55, lrz: 0.55, tx: 0, alx: 1.0, arx: 1.0, alz: -0.3, arz: -0.3, hx: -0.5 }, 'out');
    // arm IK: hands planted on the table while vaulting, fists to the zombie's face while punching (see IK in A)
    t.k('ikl', 15.0, 0).k('ikl', 15.2, 1, 'out').k('ikl', 15.62, 1, 'lin').k('ikl', 15.72, 0, 'io');
    t.k('ikr', 15.0, 0).k('ikr', 15.2, 1, 'out').k('ikr', 15.62, 1, 'lin').k('ikr', 15.72, 0, 'io');
    t.k('ikl', 16.8, 0).k('ikl', 16.9, 1, 'out').k('ikl', 19.5, 1, 'lin').k('ikl', 19.9, 0, 'io');
    t.k('ikr', 16.8, 0).k('ikr', 16.9, 1, 'out').k('ikr', 19.5, 1, 'lin').k('ikr', 19.9, 0, 'io');
    // punches: torso drops into each strike, shoulders twist into it
    const LEAN = 1.05;
    T.punches.forEach((tp, i) => {
      t.k('rx', tp - 0.25, LEAN, 'io').k('rx', tp, LEAN + 0.12, 'snap').k('rx', tp + 0.2, LEAN, 'out');
      t.k('ty', tp - 0.25, i % 2 ? 0.2 : -0.2, 'io').k('ty', tp, i % 2 ? -0.15 : 0.15, 'snap');
      t.k('hx', tp - 0.1, -0.6).k('hx', tp, -0.35, 'snap');
    });
    // heavy breathing, look at Holden, stand
    t.k('llz', 19.4, 0.55).k('lrz', 19.4, 0.55).k('llz', 20.3, 0.15).k('lrz', 20.3, 0.15);
    t.p(20.3, { rx: 0.7, ty: 0, py: 0.56, alx: 0.9, arx: 0.9, br: 5, hx: 0.2 }, 'io');
    t.k('br', 22.5, 5).k('br', 24.5, 2);
    t.p(21.8, { rx: 0.65, hx: 0.1, hy: 0 }, 'io');
    t.p(22.8, { rx: 0.65, hy: 0, hx: 0 }, 'io');
    t.p(23.3, { py: 0.75, rx: 0.05, llx: 0, lrx: 0, kl: 0, kr: 0, llz: 0.05, lrz: 0.05, alx: 0.1, arx: 0.1, ry: -H2, px: -1.85, pz: 1.95, hx: 0 }, 'io');
    t.p(24.1, { ry: H2, px: -1.25, pz: 1.95 }, 'io'); // walk over, facing +x
    t.k('walk', 23.3, 0).k('walk', 23.5, 1, 'lin').k('walk', 24.0, 1, 'lin').k('walk', 24.2, 0, 'out');
    t.k('alx', 24.1, 0.1).k('alx', 24.6, 1.5, 'out').k('alx', 26.0, 1.5, 'lin').k('alx', 26.5, 0.1, 'io');
    t.k('hy', 24.1, 0).k('hy', 24.5, 0.0);
    t.k('tx', 24.4, 0).k('tx', 25.4, -0.25, 'io').k('tx', 26.1, 0.0, 'io');
    t.k('arx', 26.5, 0.1).k('arx', 27.0, 1.0, 'out').k('arx', 28.5, 1.0).k('arx', 29, 0.1);
  }

  // --- Holden: local tracks (inside the tipping chair) + world tracks (after detach) ---
  {
    const t = Hd.tr; t.p(0, { px: 0, pz: 0.2, ry: 0, ...seated, talk: 0, Wpx: -0.55, Wpy: 0.13, Wpz: 1.825, Wry: PI, Wrx: -H2 });
    t.k('talk', 3.8, 0).k('talk', 4.1, 1, 'out').k('talk', 6.0, 1, 'lin').k('talk', 6.4, 0);
    t.k('talk', 8.7, 0).k('talk', 8.9, 0.8).k('talk', 9.4, 0);
    t.k('alx', 4.4, 1.1).k('alx', 4.9, 1.6, 'out').k('alz', 4.4, 0.1).k('alz', 4.9, 0.6, 'out').k('arx', 4.4, 1.1).k('arx', 4.9, 1.6, 'out').k('arz', 4.4, 0.1).k('arz', 4.9, 0.6, 'out');
    t.k('alx', 5.9, 1.6).k('alx', 6.4, 1.1).k('alz', 5.9, 0.6).k('alz', 6.4, 0.1).k('arx', 5.9, 1.6).k('arx', 6.4, 1.1).k('arz', 5.9, 0.6).k('arz', 6.4, 0.1);
    t.k('hx', 2.0, 0).k('hx', 2.3, 0.2).k('hx', 2.9, 0);
    t.k('rx', 6.6, 0).k('rx', 7.2, -0.1, 'out').k('rx', 8.4, -0.1).k('rx', 8.9, 0);
    // hears the knock: looks to the door (his right: head turns negative), eyes wide
    t.k('hy', 9.65, 0).k('hy', 10.0, -0.45, 'out').k('hy', 11.4, -0.45).k('hy', 11.7, -0.2).k('hy', 12.2, -0.5);
    t.k('tx', 11.4, 0).k('tx', 11.9, -0.12, 'out'); t.k('rx', 12.9, 0);
    t.k('alx', 11.4, 1.1).k('alx', 12.0, 1.5, 'out').k('arx', 11.4, 1.1).k('arx', 12.0, 1.5, 'out');
    // burst: freezes, the zombie leaps, he is hit and tips over backwards with the chair
    t.k('hy', 13.1, -0.5).k('hy', 13.9, -0.4);
    t.p(14.3, { alx: 1.5, arx: 1.5, alz: 0.1, arz: 0.1, llx: H2, lrx: H2 }, 'io');
    t.p(14.55, { alx: 2.4, arx: 2.4, alz: 0.5, arz: 0.5, hx: -0.2 }, 'out');
    t.p(14.9, { alx: 2.9, arx: 2.9, alz: 0.9, arz: 0.9, llx: 1.9, lrx: 2.1, llz: 0.4, lrz: 0.4, hx: -0.4, hy: 0.2 }, 'out');
    t.p(15.45, { alx: 1.2, arx: 2.2, alz: 0.5, arz: 0.7, llx: 2.7, lrx: 2.4, llz: 0.25, lrz: 0.4, hx: -0.2 }, 'io');
    t.p(15.9, { llx: 0.4, lrx: 0.2, llz: 0.2, lrz: 0.3, alx: 1.8, arx: 2.0, alz: 0.3, arz: 0.3 }, 'in2');
    // local root: slides sideways off the chair at the end of the fall
    t.k('px', 14.55, 0).k('px', 15.0, 0).k('px', 15.5, 0.55, 'out');
    t.k('pz', 14.55, 0.2).k('pz', 15.5, 0.13, 'io');
    // world root (after detach): lying, then rises (see tracks below)
    t.p(T.detachH, { Wpx: -0.55, Wpy: 0.13, Wpz: 1.825, Wry: PI, Wrx: -H2, Wrt: 0, Wrz: 0 });
    // pushes at the zombie, goes limp, chest heaving
    t.k('alx', 16.0, 1.8).k('alx', 16.2, 2.4, 'out').k('alx', 16.4, 1.7, 'io').k('arx', 16.0, 2.0).k('arx', 16.2, 2.5, 'out').k('arx', 16.4, 1.7, 'io');
    t.k('alx', 17.0, 0.4, 'io').k('arx', 17.0, 0.6, 'io').k('alz', 17.0, 0.5).k('arz', 17.0, 0.5);
    t.k('br', 16.5, 3).k('br', 24, 3);
    t.k('hy', 16.5, 0).k('hy', 17.2, 0.55, 'io').k('hy', 19.6, 0.55).k('hy', 21.0, 0.0, 'io');
    t.k('hx', 16.5, 0).k('hx', 17.2, 0.25).k('hx', 21.0, 0.25).k('hx', 22.0, 0);
    // hand to forehead
    t.k('arx', 21.3, 0.6).k('arx', 22.1, 2.4, 'out').k('arx', 23.0, 2.4).k('arx', 23.4, 0.5, 'io');
    // sits up (torso lean tx, legs stay flat), reaches for the hand, gets pulled up
    t.k('tx', 22.9, 0).k('tx', 23.9, 1.45, 'io');
    t.k('alx', 23.4, 0.5).k('alx', 24.0, 0.2, 'io').k('alz', 23.4, 0.5).k('alz', 24.0, 0.5, 'io');
    t.k('alz', 24.4, 0.5).k('alz', 24.9, 1.5, 'out').k('alx', 24.4, 0.2).k('alx', 24.9, 0.2);
    t.k('alz', 26.2, 1.5).k('alz', 26.8, 0.1, 'io').k('alx', 26.0, 0.2).k('alx', 26.8, 0.1, 'io');
    t.k('Wpy', 25.0, 0.13).k('Wpy', 25.9, 0.75, 'io');
    t.k('Wrx', 24.9, -H2).k('Wrx', 25.9, 0.0, 'io');
    t.k('tx', 24.9, 1.45).k('tx', 25.9, 0.0, 'io');
    t.k('llx', 24.9, 0.4).k('llx', 25.9, 0, 'io').k('lrx', 24.9, 0.2).k('lrx', 25.9, 0, 'io'); t.k('llz', 25.9, 0.2).k('lrz', 25.9, 0.2).k('llz', 26.5, 0.05).k('lrz', 26.5, 0.05);
    t.k('hy', 26.2, 0).k('hy', 26.8, 0.0).k('hx', 26.9, 0).k('hx', 27.3, 0.25).k('hx', 27.8, 0).k('hx', 28.2, 0.2).k('hx', 28.7, 0);
    t.k('hy', 27.0, 0).k('hy', 27.6, H2 * 0.8, 'io').k('hy', 29, H2 * 0.8);
  }

  // --- Zombie ---
  {
    const t = Z.tr;
    t.p(12.9, { px: 2.5, py: 0.75, pz: -5.6, ry: -0.3, rx: 0.12, alx: 1.5, arx: 1.5, alz: 0.04, arz: 0.04, walk: 1, hx: 0.1 });
    t.p(T.leap, { px: 1.45, pz: -0.9, ry: -0.3 }, 'lin');
    t.k('ry', T.leap, -0.3).k('ry', T.leap + 0.25, -0.75, 'out');
    t.k('walk', T.leap, 1).k('walk', T.leap + 0.05, 0);
    t.k('py', T.leap, 0.75).k('py', 14.35, 1.35, 'out').k('py', T.impact, 1.0, 'in2');
    t.k('px', T.leap, 1.45).k('px', T.impact, 0.2, 'lin').k('pz', T.leap, -0.9).k('pz', T.impact, 0.35, 'lin');
    t.k('rx', T.leap, 0.12).k('rx', T.impact, 1.3, 'io');
    t.p(T.impact, { alx: 2.9, arx: 2.9, llx: -0.5, lrx: -0.2, hx: -0.6 }, 'out');
    // rides Holden down
    t.p(15.0, { px: -0.15, py: 0.95, pz: 1.0, rx: 1.35, ry: -0.45 }, 'io');
    t.p(T.floorHit, { px: -0.55, py: 0.42, pz: 1.78, ry: 0, rx: H2, rt: 0, llx: 0, lrx: 0, alx: 2.6, arx: 2.6, alz: 0.3, arz: 0.3 }, 'in2');
    t.k('py', 15.6, 0.46, 'out').k('py', 15.8, 0.42, 'io');
    // claws at Holden
    t.k('alx', 15.9, 2.6).k('alx', 16.1, 1.9, 'io').k('alx', 16.3, 2.7, 'io').k('arx', 15.9, 2.6).k('arx', 16.1, 2.7, 'io').k('arx', 16.3, 1.9, 'io');
    t.k('hx', 15.5, -0.6).k('hx', 15.9, -0.2, 'io').k('hx', 16.2, -0.7, 'in2');
    // tackled: slides off, flips face up, head toward -x
    t.k('px', 16.0, -0.55).k('px', T.tackle + 0.1, -0.55).k('px', 17.0, -1.95, 'out');
    t.k('pz', 16.0, 1.78).k('pz', 17.0, 1.98, 'out');
    t.k('py', 16.3, 0.42).k('py', 16.7, 0.55, 'out').k('py', 17.0, 0.28, 'in2');
    t.k('ry', 16.3, 0).k('ry', 17.0, -H2, 'out');
    t.k('rt', 16.3, 0).k('rt', 17.0, PI, 'out');
    t.k('alx', 16.4, 1.9).k('alx', 17.0, 1.5).k('arx', 16.4, 1.9).k('arx', 17.0, 1.6);
    t.k('hx', 16.4, -0.7).k('hx', 17.0, 0.0);
    // punched: arms flail, then death: tips over onto its side
    T.punches.forEach((tp, i) => { t.k('alz', tp, 0.3).k('arz', tp, 0.3); });
    t.k('alx', 18.9, 1.5).k('alx', 19.2, 0.9).k('arx', 18.9, 1.6).k('arx', 19.2, 0.6);
    t.k('rt', T.die, PI).k('rt', T.die + 0.6, PI + 1.45, 'io');
    t.k('py', T.die, 0.28).k('py', T.die + 0.6, 0.3, 'io');
    t.k('llx', 19.4, 0).k('llx', 19.9, 0.35).k('lrx', 19.4, 0).k('lrx', 19.9, -0.2).k('alx', 19.4, 0.9).k('alx', 19.9, 0.2).k('arx', 19.4, 0.6).k('arx', 19.9, 0.1);
  }

  // props
  const doorTr = new Tr(), chairTr = new Tr();
  chairTr.k('z', 14.5, 0).k('z', 15.0, -0.4, 'out');
  chairTr.k('tilt', 14.55, 0).k('tilt', 14.7, -0.12, 'out').k('tilt', T.floorHit, -H2, 'in2').k('tilt', 15.6, -1.46, 'out').k('tilt', 15.8, -H2, 'in2');
  chairTr.k('slide', 15.45, 0).k('slide', 15.9, 0.0);

  // ---------- apply poses ----------
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // a punch's hit reaction: snaps in over 40 ms, then eases back
  const react = (t, tp) => { const d = t - tp; return d < 0 || d > 0.6 ? 0 : d < 0.04 ? d / 0.04 : Math.exp(-(d - 0.04) * 6); };
  const _v = new THREE.Vector3(), _w = new THREE.Vector3();
  // two-bone arm IK: points the shoulder + elbow so the fist reaches a world point. w blends from the keyed pose.
  const ikArm = (r, left, target, w) => {
    const arm = left ? r.armL : r.armR, el = left ? r.elbowL : r.elbowR;
    const loc = r.upper.worldToLocal(_v.copy(target)).sub(arm.position);
    const d = Math.min(loc.length(), 0.745); loc.normalize();
    const phi = Math.acos(d / 0.75);
    const rz0 = Math.asin(clamp(loc.x, -1, 1)), rx0 = Math.atan2(-loc.z, -loc.y) + phi;
    const cx = arm.rotation.x, cz = arm.rotation.z;
    arm.rotation.x = cx + wrapPi(rx0 - cx) * w; arm.rotation.z = cz + (rz0 - cz) * w;
    el.rotation.x += (-2 * phi - el.rotation.x) * w;
  };
  const faceFree = new THREE.Vector3(), faceHead = new THREE.Vector3(); // zombie face point, ignoring the hit whip
  const tableHand = [new THREE.Vector3(0.22, 0.95, -0.3), new THREE.Vector3(-0.22, 0.95, -0.3)];
  const wind = [new THREE.Vector3(), new THREE.Vector3()], strike = new THREE.Vector3(), tgt = new THREE.Vector3();
  // punch curve: 0 = fist cocked at the chest, 1 = on the face. Pulls back first (anticipation), strikes fast, recovers.
  const punchA = (t, tp) => {
    const d = t - tp;
    if (d < -0.34 || d > 0.34) return null;
    if (d < -0.14) return -0.35 * EASE.out((d + 0.34) / 0.2);
    if (d < 0) return -0.35 + 1.35 * EASE.snap((d + 0.14) / 0.14);
    if (d < 0.07) return 1;
    return 1 - EASE.io((d - 0.07) / 0.27);
  };

  const A = (ch, t, hitReact = true) => {
    const g = (c) => ch.tr.g(c, t), r = ch.rig, world = ch.detach !== undefined && t >= ch.detach, p = world ? 'W' : '';
    const vis = t >= ch.vis[0] && t < ch.vis[1]; r.heading.visible = vis; if (!vis) return;
    const par = world ? scene : ch.localParent; if (r.heading.parent !== par) par.add(r.heading);
    r.heading.position.set(g(p + 'px'), g(p + 'py'), g(p + 'pz')); r.heading.rotation.y = g(p + 'ry');
    let hx = g('hx'), hy = g('hy'), hz = g('hz'), tx = g('tx'), ty = g('ty'), llx = g('llx'), lrx = g('lrx');
    let alx = g('alx'), arx = g('arx'), alz = g('alz'), arz = g('arz'), py = 0;
    const lc = g('lc'), llz = g('llz'), lrz = g('lrz');
    // knees: automatic tuck when the hips are flexed (seated, falling); explicit kl/kr once lc=1
    const auto = (x) => clamp((x - 0.4) / 0.9, 0, 1) * 1.45;
    let kl = auto(llx) * (1 - lc) + g('kl') * lc, kr = auto(lrx) * (1 - lc) + g('kr') * lc;
    const br = g('br'), tk = g('talk'), wk = g('walk');
    if (tk > 0) {
      const f = (t * 5.3) % 6.283;
      alx += tk * 0.35 * Math.max(0, Math.sin(t * 4.3)); arx += tk * 0.3 * Math.max(0, Math.sin(t * 3.7 + 1));
      alz += tk * 0.12 * Math.sin(t * 2.9); arz += tk * 0.12 * Math.sin(t * 3.3);
      hx += tk * 0.07 * Math.sin(f); hy += tk * 0.12 * Math.sin(t * 1.7 + (ch === L ? 0 : 2));
    }
    if (wk > 0) {
      const ph = t * ch.walkF, s = Math.sin(ph);
      llx += wk * 0.9 * s; lrx -= wk * 0.9 * s; alx -= wk * ch.armSwing * s; arx += wk * ch.armSwing * s; py += wk * 0.05 * Math.abs(Math.cos(ph));
      kl += wk * 0.7 * Math.max(0, -s); kr += wk * 0.7 * Math.max(0, s);
    }
    let rx = g(p + 'rx'), rt = g(p + 'rt');
    // zombie damage reactions: the head whips away from each fist (left fist -> right, right fist -> left), torso twists a little
    if (ch === Z && hitReact) {
      T.punches.forEach((tp, i) => { const u = react(t, tp), s = i % 2 ? -1 : 1; hy += s * 1.15 * u; hx += 0.2 * u; ty += s * 0.22 * u; tx -= 0.1 * u; });
      const pz = pulse(t, T.tackle + 0.05, 7); tx -= 0.25 * pz;
    }
    r.heading.position.y += py;
    r.root.rotation.set(rx, rt, g(p + 'rz'));
    r.upper.rotation.set(tx, ty, g('tz'));
    r.upper.position.y = br * 0.004 * Math.sin(t * 3.0 * (br > 2 ? 2.2 : 1));
    r.neck.rotation.set(hx + br * 0.01 * Math.sin(t * 3.0), hy, hz);
    const autoEl = (x) => (ch.straightArms ? 0 : clamp(x - 0.5, 0, 1.5) * 0.45);
    r.armL.rotation.set(-alx, 0, alz); r.armR.rotation.set(-arx, 0, -arz);
    r.elbowL.rotation.set(-autoEl(alx), 0, 0); r.elbowR.rotation.set(-autoEl(arx), 0, 0);
    r.legL.rotation.set(-llx - lc * rx, 0, llz); r.legR.rotation.set(-lrx - lc * rx, 0, -lrz);
    r.kneeL.rotation.x = kl; r.kneeR.rotation.x = kr;
    // Linearcy: IK for hands on the table (vault) and fists on the zombie's face (punches)
    if (ch === L) {
      const wl = g('ikl'), wr = g('ikr');
      if (wl > 0 || wr > 0) {
        r.heading.updateMatrixWorld(true);
        const pu = t >= T.punches[0] - 0.4;
        [[true, wl, 0], [false, wr, 1]].forEach(([left, w, k]) => {
          if (w <= 0) return;
          if (!pu) { ikArm(r, left, tableHand[k], w); return; }
          // fist cocked beside the chest (upper-local), then to the face; each arm owns the punches i%2 == k
          wind[k].set(left ? 0.3 : -0.3, 0.62, 0.22); r.upper.localToWorld(wind[k]);
          let a = 0, ti = -1;
          T.punches.forEach((tp, i) => { if (i % 2 === k) { const v = punchA(t, tp); if (v !== null && (ti < 0 || Math.abs(t - tp) < Math.abs(t - T.punches[ti]))) { a = v; ti = i; } } });
          strike.copy(faceFree).addScaledVector(zFace, 0.03); strike.addScaledVector(zSide, left ? 0.09 : -0.09);
          tgt.lerpVectors(wind[k], strike, a);
          ikArm(r, left, tgt, w);
        });
      }
    }
    // hit flash: Minecraft damage tint (red multiply, texture stays readable) + a faint red glow
    if (ch === Z) {
      let f = 0; T.punches.forEach((tp) => { const d = t - tp; if (d >= 0 && d < 0.5) f = Math.max(f, d < 0.04 ? 1 : Math.exp(-(d - 0.04) * 6)); });
      { const d = t - (T.tackle + 0.05); if (d >= 0 && d < 0.5) f = Math.max(f, Math.exp(-d * 7)); }
      if (t > T.die && t < T.poof) f = Math.max(f, 0.55 + 0.25 * Math.sin(t * 40));
      for (const m of r.mats) { m.color.setRGB(2.2 + 1.6 * f, 2.2 * (1 - 0.5 * f), 2.2 * (1 - 0.55 * f)); m.emissive.setRGB(f * 0.1, f * 0.005, 0); }
    }
  };
  const zFace = new THREE.Vector3(), zSide = new THREE.Vector3();
  // zombie face point at time t without the whip (so a fist lands where the face was)
  const sampleFace = (t) => {
    A(Z, t, false); Z.rig.heading.updateMatrixWorld(true);
    const n = Z.rig.neck; n.localToWorld(faceFree.set(0, 0.2, 0.25));
    zFace.set(0, 0, 1).transformDirection(n.matrixWorld); zSide.set(1, 0, 0).transformDirection(n.matrixWorld);
  };

  // ---------- particles (stateless: positions are a function of time) ----------
  const MAXP = 1800;
  const litMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), MAXP);
  const fxMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), MAXP);
  litMesh.castShadow = true; for (const m of [litMesh, fxMesh]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
  const parts = []; const R = rng(1234);
  const add = (o) => parts.push(o);
  const rr = (a, b) => a + (b - a) * R();
  const col = new THREE.Color();
  const burstWood = (t0, c, n, spread = 3.5) => {
    for (let i = 0; i < n; i++) {
      const long = R() < 0.4, s = rr(0.04, 0.12);
      add({ k: 'lit', t0, life: rr(1.6, 2.8), p: [c[0] + rr(-0.4, 0.4), c[1] + rr(-0.9, 0.9), c[2] + rr(-0.05, 0.05)], v: [rr(-spread, spread) * 0.6, rr(1, 4.2), rr(0.3, spread)], g: -9.8, s: long ? [s * 0.5, s * 0.5, s * 3] : [s, s, s], spin: [rr(-9, 9), rr(-9, 9), rr(-9, 9)], c: col.setHSL(0.08, rr(0.4, 0.55), rr(0.22, 0.46)).getHex(), floor: 0.04 });
    }
  };
  const sparks = (t0, c, n, hex = [0xffffff, 0xff3030, 0xffb0a0], spd = 2.4) => {
    for (let i = 0; i < n; i++) { const s = rr(0.03, 0.08); add({ k: 'fx', t0, life: rr(0.35, 0.7), p: [...c], v: [rr(-spd, spd), rr(0.5, spd * 1.4), rr(-spd, spd)], g: -7, s: [s, s, s], spin: [0, 0, 0], c: hex[(R() * hex.length) | 0], floor: 0.0, shrink: true }); }
  };
  const smoke = (t0, c, n, spread = 0.5, rise = 1.2, size = 0.3, life = 1.1, lo = 0.78, hi = 0.97) => {
    for (let i = 0; i < n; i++) { const s = rr(size * 0.6, size * 1.3), v = rr(lo, hi); add({ k: 'fx', t0: t0 + rr(0, 0.12), life: rr(life * 0.7, life * 1.2), p: [c[0] + rr(-spread, spread) * 0.5, c[1] + rr(0, 0.3), c[2] + rr(-spread, spread) * 0.5], v: [rr(-spread, spread), rr(rise * 0.4, rise), rr(-spread, spread)], g: 0, s: [s, s, s], spin: [0, 0, 0], c: col.setRGB(v, v, v).getHex(), floor: -9, puff: true }); }
  };
  const dust = (t0, c, n) => { for (let i = 0; i < n; i++) { const s = rr(0.08, 0.18), v = rr(0.05, 0.1); add({ k: 'fx', t0, life: rr(0.5, 0.9), p: [c[0] + rr(-0.5, 0.5), 0.06, c[2] + rr(-0.5, 0.5)], v: [rr(-1, 1), rr(0.2, 0.9), rr(-1, 1)], g: -0.6, s: [s, s, s], spin: [0, 0, 0], c: col.setRGB(v * 1.1, v, v * 0.9).getHex(), floor: -9, puff: true }); } };

  burstWood(T.burst, [2.5, 1.0, -4.4], 70);
  sparks(T.burst, [2.5, 1.0, -4.4], 25, [0xffd9a0, 0xc8a060]);
  smoke(T.burst, [2.5, 0.6, -4.2], 10, 1.0, 0.6, 0.35, 1.3, 0.07, 0.12);
  dust(T.floorHit, [-0.1, 0, 1.8], 16); dust(T.floorHit + 0.05, [-0.55, 0, 2.2], 10);
  dust(T.vault + 1.0, [0, 0, 0.95], 6);
  dust(T.tackle + 0.1, [-0.9, 0, 1.95], 12);
  T.knock.forEach((k, i) => sparks(k, [2.5, 1.1, -4.3], 4 + i * 2, [0xd8b078, 0x9a7440], 1.2));
  const hitSpots = []; // filled after poses exist (head world position)
  const tmp = new THREE.Vector3();
  const head = (t) => { sampleFace(t); return [faceFree.x, faceFree.y + 0.04, faceFree.z]; };
  T.punches.forEach((tp, i) => { const c = head(tp + 0.01); hitSpots.push(c); sparks(tp, c, 14 + i * 2); sparks(tp, c, 5, [0x58a83a, 0x3c7a2a], 1.8); });
  { const c = head(T.die + 0.5); smoke(T.poof, [c[0] + 0.3, 0.3, c[2]], 22, 0.8, 1.0, 0.13, 1.3, 0.14, 0.26); sparks(T.poof, [c[0] + 0.3, 0.5, c[2]], 14, [0xe8ffc0, 0xb0ff60], 1.8); }
  litMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3), 3);
  fxMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3), 3);
  const litList = parts.filter((p) => p.k === 'lit'), fxList = parts.filter((p) => p.k === 'fx');
  litList.forEach((p, i) => { p.i = i; }); fxList.forEach((p, i) => { p.i = i; });
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  const updateParts = (mesh, list, t) => {
    let n = 0;
    for (const p of list) {
      const d = t - p.t0; if (d < 0 || d > p.life) continue;
      let y = p.p[1] + p.v[1] * d + 0.5 * p.g * d * d, x = p.p[0] + p.v[0] * d, z = p.p[2] + p.v[2] * d, dd = d;
      if (y < p.floor) { // landed: freeze at the landing time
        const disc = p.v[1] * p.v[1] - 2 * p.g * (p.p[1] - p.floor); dd = Math.min(d, (-p.v[1] - Math.sqrt(Math.max(0, disc))) / p.g);
        x = p.p[0] + p.v[0] * dd * 0.9; z = p.p[2] + p.v[2] * dd * 0.9; y = p.floor;
      }
      const u = d / p.life; let k = 1;
      if (p.puff) k = (0.5 + u * 1.6) * (1 - u * u * u); else if (p.shrink) k = 1 - u; else if (u > 0.8) k = (1 - u) * 5;
      if (k <= 0.001) continue;
      pos.set(x, y + (p.k === 'lit' ? p.s[1] * 0.5 : 0), z);
      eul.set(p.spin[0] * dd, p.spin[1] * dd, p.spin[2] * dd); q.setFromEuler(eul);
      sc.set(p.s[0] * k, p.s[1] * k, p.s[2] * k); mtx.compose(pos, q, sc);
      mesh.setMatrixAt(n, mtx);
      if (mesh.userData.map) { /* colors are written once; index mapping below */ }
      mesh.userData.idx[n] = p.i; n++;
    }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
  };
  litMesh.userData.idx = []; fxMesh.userData.idx = [];
  // colors depend on the live index, so rewrite them from the stored index each frame (cheap, small counts)
  const refreshColors = (mesh, list) => { const c = new THREE.Color(); for (let i = 0; i < mesh.count; i++) { mesh.setColorAt(i, c.setHex(list[mesh.userData.idx[i]].c)); } mesh.instanceColor.needsUpdate = true; };

  // ---------- camera shots ----------
  // [t0, t1, fromPos, fromLook, toPos, toLook, fov0, fov1]
  const SH = [
    [0, 3.8, [3.6, 1.5, 2.6], [0, 1.0, 0], [3.0, 1.45, 2.1], [0, 1.0, 0], 40, 38],
    [3.8, 6.7, [2.5, 1.7, 4.1], [0.0, 1.4, -0.9], [2.2, 1.65, 3.8], [0.0, 1.4, -0.9], 30, 28],
    [6.7, 9.5, [-2.5, 1.7, -4.1], [0.0, 1.4, 0.9], [-2.2, 1.65, -3.8], [0.0, 1.4, 0.9], 30, 28],
    [9.5, 11.0, [-1.9, 1.5, 1.7], [2.5, 1.1, -4.5], [-1.7, 1.5, 1.5], [2.5, 1.1, -4.5], 45, 43],
    [11.0, 12.2, [3.4, 1.5, -0.3], [2.5, 1.1, -4.5], [3.1, 1.45, -0.8], [2.5, 1.1, -4.5], 42, 38],
    [12.2, 13.0, [1.8, 1.2, -1.6], [2.5, 1.1, -4.5], [2.0, 1.25, -2.0], [2.5, 1.1, -4.5], 38, 34],
    [13.0, 14.15, [-0.2, 0.9, -1.7], [2.2, 1.0, -3.8], [0.6, 0.9, -1.8], [1.6, 1.0, -2.4], 62, 58],
    [14.15, 14.75, [3.3, 1.35, -0.2], [0.2, 1.0, 0.7], [3.1, 1.3, 0.0], [0.0, 0.9, 0.5], 52, 54],
    [14.75, 16.2, [3.1, 1.0, -2.9], [0.0, 1.05, -0.1], [3.2, 0.9, -1.9], [0.0, 1.0, 0.5], 48, 48],
    [16.2, 17.0, [0.6, 1.2, 5.4], [-1.0, 0.55, 1.6], [-3.4, 1.3, 5.2], [-2.2, 0.45, 1.95], 42, 40],
    [17.0, 19.2, [-6.1, 1.75, 2.5], [-2.9, 0.4, 1.97], [-5.6, 1.6, 2.1], [-2.9, 0.4, 1.97], 34, 32],
    [19.2, 20.3, [-1.2, 1.9, 1.0], [-2.5, 0.2, 1.95], [-1.4, 1.8, 1.2], [-2.5, 0.2, 1.95], 45, 42],
    [20.3, 22.4, [-3.9, 1.15, 0.3], [-2.1, 0.7, 1.95], [-3.7, 1.1, 0.5], [-2.05, 0.7, 1.95], 38, 34],
    [22.4, 24.6, [0.9, 1.3, 3.9], [-0.9, 0.35, 1.9], [0.8, 1.35, 3.6], [-0.9, 0.45, 1.9], 42, 40],
    [24.6, 28.4, [-4.2, 1.5, -0.3], [-0.9, 1.05, 1.9], [-3.9, 1.5, 0.0], [-0.9, 1.1, 1.9], 40, 38],
    [28.4, 99, [-0.1, 1.35, -0.3], [-0.9, 1.0, 1.9], [-0.4, 1.4, -0.5], [-0.9, 1.0, 1.9], 40, 42],
  ];
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const lerp3 = (a, b, u, out) => out.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
  const SHAKES = [[T.knock[0], 0.012, 0.25], [T.knock[1], 0.012, 0.25], [T.knock[2], 0.025, 0.3], [T.knock[3], 0.035, 0.35], [T.knock[4], 0.05, 0.4], [T.burst, 0.16, 0.9],
    [T.impact, 0.12, 0.5], [T.floorHit, 0.14, 0.55], [T.tackle + 0.05, 0.14, 0.45], [T.poof, 0.04, 0.3], ...T.punches.map((p, i) => [p, 0.07 + i * 0.008, 0.28])];
  const shakeAmt = (t) => { let a = 0; for (const [t0, amp, dur] of SHAKES) { const d = t - t0; if (d >= 0 && d < dur) a += amp * (1 - d / dur) ** 2; } return a; };

  // ---------- lights ----------
  const flick = (t, s) => 0.86 + 0.07 * Math.sin(t * 9.1 + s) + 0.05 * Math.sin(t * 23.7 + s * 2) + 0.03 * Math.sin(t * 51 + s * 3);

  // ---------- post-process: grade, vignette, glow, chromatic shake, fade ----------
  const rt = new THREE.WebGLRenderTarget(16, 16, { samples: 4, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace });
  const post = new THREE.ShaderMaterial({
    uniforms: { tex: { value: rt.texture }, res: { value: new THREE.Vector2(1280, 720) }, time: { value: 0 }, aber: { value: 0 }, red: { value: 0 }, fade: { value: 0 }, vig: { value: 0.9 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `
      uniform sampler2D tex; uniform vec2 res; uniform float time, aber, red, fade, vig; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      vec3 smp(vec2 uv){ return texture2D(tex, uv).rgb; }
      void main(){
        vec2 uv = vUv, c = uv - .5;
        float a = aber * (0.4 + dot(c,c)*2.0);
        vec3 col = vec3(smp(uv + c*a).r, smp(uv).g, smp(uv - c*a).b);
        // cheap glow of bright areas
        vec3 g = vec3(0.);
        for (int i=0;i<8;i++){ float an = float(i)*0.785398; vec2 o = vec2(cos(an), sin(an));
          g += max(smp(uv + o*3./res.y*2.) - 1.1, 0.) + max(smp(uv + o*9./res.y*2.) - 1.1, 0.); }
        col += g * 0.1;
        // grade: warm highlights, teal shadows, contrast
        float l = dot(col, vec3(.299,.587,.114));
        col = mix(col, col * vec3(1.08,1.0,0.9), smoothstep(.2,1.,l));
        col += vec3(-.004,.006,.016) * (1.-smoothstep(0.,.35,l));
        col = (col - .18) * 1.1 + .18; col = max(col, 0.);
        col = col / (1. + col * .22) * 1.2;      // soft shoulder
        float v = 1. - dot(c,c) * 1.55 * vig; col *= clamp(v, 0., 1.);
        col = mix(col, col * vec3(1.,.25,.2) + vec3(.35,0.,0.)*red, red);
        col += (hash(uv*res + time) - .5) * .02;
        col *= (1. - fade);
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post); quad.frustumCulled = false;
  const postScene = new THREE.Scene(); postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const dbg = {}; // debug overrides: ep.dbg.cam = [pos, look, fov]
  let W = 0, Hh = 0;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(2, Math.floor(canvas.clientWidth * dpr)), h = Math.max(2, Math.floor(canvas.clientHeight * dpr));
    if (w === W && h === Hh) return; W = w; Hh = h;
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); rt.setSize(w, h); post.uniforms.res.value.set(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  };

  // ---------- door ----------
  const doorHome = room.door.position.clone();
  const fadeAt = (t) => {
    let f = 0;
    if (t < 1.4) f = 1 - EASE.out(t / 1.4);
    if (t > 28.6) f = Math.min(1, (t - 28.6) / 1.6);
    return f;
  };

  const render = (t, aberBoost = 0) => {
    resize();
    // characters, props
    sampleFace(t); A(L, t); A(Hd, t); A(Z, t);
    if (dbg.stand) { // lineup of all three, standing, for checking skins
      [L, Hd, Z].forEach((c, i) => { const r = c.rig; scene.add(r.heading); r.heading.visible = true; r.heading.position.set(-1.2 + i * 1.2, 0.75, -3); r.heading.rotation.set(0, dbg.stand === 'back' ? PI : 0, 0); r.root.rotation.set(0, 0, 0); r.upper.rotation.set(0, 0, 0); r.neck.rotation.set(0, 0, 0); r.armL.rotation.set(0, 0, 0.1); r.armR.rotation.set(0, 0, -0.1); r.legL.rotation.set(0, 0, 0); r.legR.rotation.set(0, 0, 0); for (const m of r.mats) m.emissive.setRGB(0, 0, 0); });
    }
    chairL.position.z = -1.25 + chairTr.g('z', t) * 0 - (t > 14.5 ? Math.min(1, (t - 14.5) / 0.5) * 0.35 : 0);
    chairHtilt.rotation.x = chairTr.g('tilt', t);
    // door: knocks bulge/shake it, then it is gone
    const broken = t >= T.burst;
    room.door.visible = !broken;
    let dk = 0; T.knock.forEach((k, i) => { dk += pulse(t, k, 10, 0.5) * (0.4 + i * 0.35); });
    room.door.position.set(doorHome.x + Math.sin(t * 90) * 0.006 * dk, doorHome.y, doorHome.z + 0.045 * Math.min(dk, 1.2));
    room.door.rotation.z = Math.sin(t * 70) * 0.004 * dk;
    // lights
    room.lampLight.intensity = 6 * flick(t, 0); room.lantern.children[4].material.color.setRGB(1, 0.72 + 0.1 * flick(t, 3), 0.3);
    room.torches.forEach((tc, i) => { tc.l.intensity = tc.base * flick(t, i * 5 + 1.3); });
    room.doorLight.intensity = broken ? 5 + 2 * Math.sin(t * 2) : 0;
    room.hemi.intensity = 2.8 + (t > T.burst ? 0.2 : 0);
    // zombie hit: brief white-red light pop near the face
    // particles
    updateParts(litMesh, litList, t); refreshColors(litMesh, litList);
    updateParts(fxMesh, fxList, t); refreshColors(fxMesh, fxList);
    // camera
    let s = SH[SH.length - 1]; for (const sh of SH) if (t < sh[1]) { s = sh; break; }
    const u = Math.min(1, Math.max(0, (t - s[0]) / (Math.min(s[1], DURATION) - s[0]))), e = u * u * (3 - 2 * u) * 0.6 + u * 0.4;
    lerp3(s[2], s[4], e, camPos); lerp3(s[3], s[5], e, camLook);
    const sh = shakeAmt(t), tt = t * 37;
    camPos.x += sh * (Math.sin(tt * 1.3) + Math.sin(tt * 2.9) * 0.5); camPos.y += sh * (Math.sin(tt * 1.7 + 1) + Math.sin(tt * 3.1) * 0.5); camPos.z += sh * Math.sin(tt * 1.1 + 2);
    // gentle handheld drift
    camPos.x += 0.006 * Math.sin(t * 0.9); camPos.y += 0.006 * Math.sin(t * 1.3 + 1);
    camera.position.copy(camPos); camera.lookAt(camLook); camera.rotateZ(sh * 0.25 * Math.sin(tt * 1.9));
    camera.fov = s[6] + (s[7] - s[6]) * e;
    const dc = typeof dbg.cam === 'function' ? dbg.cam(t) : dbg.cam;
    if (dc) { camera.position.set(...dc[0]); camera.lookAt(...dc[1]); camera.fov = dc[2] || 40; }
    if (dbg.bright) room.hemi.intensity = dbg.bright;
    camera.updateProjectionMatrix();
    // flicker-sensitive fog
    // render
    renderer.setRenderTarget(rt); renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    post.uniforms.time.value = t % 7.3; post.uniforms.aber.value = 0.0015 + sh * 0.12 + aberBoost;
    let red = 0; T.punches.forEach((tp) => { red = Math.max(red, 0.0 + 0.0); }); post.uniforms.red.value = red;
    post.uniforms.fade.value = fadeAt(t);
    renderer.render(postScene, postCam);
  };

  // ---------- sound cues: [time, fn(audio)] ----------
  const sfx = [];
  const S = (t, fn) => sfx.push([t, fn]);
  S(0, (a) => a.startAmbience());
  T.knock.forEach((k, i) => S(k, (a) => a.play('door_knock', { gain: 0.55 + i * 0.12, v: i, rate: 1 + i * 0.03, pan: 0.5 })));
  S(T.burst - 0.02, (a) => { a.play('door_break', { gain: 1, pan: 0.5 }); a.play('wood_smash', { gain: 0.8, pan: 0.5 }); });
  S(T.burst + 0.15, (a) => a.play('zombie_groan', { gain: 0.9, pan: 0.4 }));
  [13.4, 13.67, 13.94].forEach((ts, i) => S(ts, (a) => a.play('footsteps_wood', { gain: 0.8, v: i, rate: 0.9 })));
  S(T.leap - 0.1, (a) => a.play('zombie_groan2', { gain: 0.8, rate: 1.15 }));
  S(T.impact, (a) => { a.play('body_hit', { gain: 1 }); a.play('wood_smash', { gain: 0.45, rate: 0.8 }); });
  S(T.impact + 0.2, (a) => a.play('chair_clatter', { gain: 0.45, rate: 0.9 }));
  S(T.floorHit, (a) => { a.play('body_hit', { gain: 1, rate: 0.8 }); a.play('chair_clatter', { gain: 0.9, rate: 1.05 }); a.play('wood_smash', { gain: 0.6, rate: 0.7 }); });
  S(T.floorHit + 0.15, (a) => a.play('body_hit', { gain: 0.5, rate: 0.7 }));
  S(14.7, (a) => a.play('chair_clatter', { gain: 0.35, rate: 0.7 }));
  S(14.9, (a) => a.play('footsteps_wood', { gain: 0.7, v: 0 })); S(15.2, (a) => a.play('body_hit', { gain: 0.35, rate: 1.7 })); // hands slap the table
  S(15.88, (a) => { a.play('footsteps_wood', { gain: 1.2, v: 1 }); a.play('body_hit', { gain: 0.5, rate: 1.1 }); });
  S(T.tackle + 0.03, (a) => { a.play('body_hit', { gain: 1, rate: 0.9 }); a.play('punch2', { gain: 0.6, rate: 0.8 }); a.play('zombie_hurt2', { gain: 0.8, rate: 0.9 }); });
  T.punches.forEach((p, i) => S(p, (a) => { a.play(i % 2 ? 'punch2' : 'punch', { gain: i % 2 ? 0.55 : 0.9, v: i, rate: 0.95 + (i % 3) * 0.06 }); a.play('body_hit', { gain: 0.35, rate: 1.4 }); if (i % 2 === 0) a.play('zombie_hurt', { gain: 0.5, rate: 0.9 + i * 0.05 }); }));
  S(T.die, (a) => a.play('zombie_death', { gain: 0.9 }));
  S(T.die + 0.5, (a) => a.play('body_hit', { gain: 0.5, rate: 0.7 }));
  S(T.poof, (a) => a.puff());
  [23.5, 23.85, 24.2].forEach((ts, i) => S(ts, (a) => a.play('footsteps_wood', { gain: 0.5, v: i, rate: 1.05 })));
  S(22.9, (a) => a.play('zombie_groan', { gain: 0.25, rate: 1.4, dur: 0.6 }));
  for (let c = 1; c < 30; c++) S(1.2 + c * 1.15, (a) => a.crackle());
  S(29.4, (a) => a.chime());
  S(29.0, (a) => a.ambienceLevel(0.4));

  return {
    render, resize, sfx, dbg, chars: { L, H: Hd, Z }, duration: DURATION, renderer, camera, scene,
    titleAlpha: (t) => (t < 29.8 ? 0 : Math.min(1, (t - 29.8) / 1.6)),
  };
}
