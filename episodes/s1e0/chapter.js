// S1E0 "Uninvited" as a manga chapter: the page layout, the shot for every panel (used by bake.html) and the lettering (used by the reader).
// Design space: the page is 1000 units wide. A row's panels overlap by K units so the gutters between them can slant.
// shot: t = moment in the old animation (episode.js), cam = [position, lookAt, fov, roll], ink = options for ink.js.
export const K = 30;      // slant overlap between neighbours in a row
export const PAGE = 1000;

// bubble: x,y = centre in % of the panel box, w = width in % of the box. kind: say | shout | whisper | box. tail: direction of the pointer.
// sfx: x,y centre %, s = font size in design units, r = rotation deg, c = 'k' (black) | 'w' (white with black outline)
export const ROWS = [
  { h: 440, bleed: true, panels: [
    { id: 'p01', w: 1000, shot: { t: 3.0, cam: [[4.3, 2.35, 4.0], [0, 1.0, -0.3], 52], ink: { gain: 2.3 } },
      bub: [{ x: 74, y: 16, w: 30, kind: 'box', text: 'MIDNIGHT. THE LAST HOUSE ON THE ROAD.' }] },
  ] },
  { h: 400, slant: 1, panels: [
    { id: 'p02', w: 540, shot: { t: 1.9, cam: { of: 'L', dist: 2.7, az: 30, el: 3, fov: 34, body: true }, ink: { gain: 1.5, contrast: 1.35, blk: 0.68 } },
      bub: [{ x: 66, y: 24, w: 52, kind: 'say', tail: 'bl', text: "YOU'RE REALLY NOT GOING TO FINISH THAT?" }] },
    { id: 'p03', w: 490, shot: { t: 5.3, cam: { of: 'H', dist: 2.7, az: -30, el: 4, fov: 32, body: true }, ink: { gain: 1.5, contrast: 1.35, ag: 2.4 } },
      bub: [{ x: 38, y: 24, w: 46, kind: 'say', tail: 'br', text: 'WATCH ME.' }] },
  ] },
  { h: 470, slant: 1, panels: [
    { id: 'p04', w: 330, shot: { t: 11.55, cam: [[1.5, 1.25, -1.3], [2.5, 1.0, -4.5], 40], ink: { gain: 2.6 } },
      sfx: [{ x: 50, y: 18, text: 'KNOCK', s: 66, r: -6, c: 'w' }, { x: 55, y: 82, text: 'KNOCK', s: 66, r: 5, c: 'w' }] },
    { id: 'p05', w: 350, shot: { t: 10.5, cam: { of: 'H', dist: 1.8, az: 14, el: 2, fov: 40, up: 0.0 }, ink: { gain: 1.5, contrast: 1.35, ag: 2.4 } },
      bub: [{ x: 50, y: 88, w: 70, kind: 'whisper', tail: 'tc', text: '...DID YOU HEAR THAT?' }] },
    { id: 'p06', w: 380, shot: { t: 11.1, cam: { of: 'L', dist: 1.8, az: -14, el: 2, fov: 40, up: 0.0 }, ink: { gain: 1.5, contrast: 1.35, blk: 0.68 } } },
  ] },
  { h: 600, bleed: true, panels: [
    { id: 'p07', w: 1000, shot: { t: 13.3, cam: [[2.1, 0.45, -1.3], [2.5, 1.25, -4.5], 56], ink: { gain: 2.4, silh: 0.5, lw: 2, edgeK: 1.2 } },
      sfx: [{ x: 36, y: 80, text: 'CRASH!!', s: 175, r: -5, c: 'w' }] },
  ] },
  { h: 420, slant: 1, panels: [
    { id: 'p08', w: 500, shot: { t: 13.5, cam: { of: 'Z', dist: 2.1, az: 0, el: -4, fov: 28 }, ink: { gain: 3 } },
      sfx: [{ x: 22, y: 82, text: 'GRRRH...', s: 56, r: -4, c: 'w' }] },
    { id: 'p09', w: 530, shot: { t: 13.3, cam: { of: 'L', dist: 2.3, az: 20, el: 3, fov: 34 }, ink: { gain: 1.5, contrast: 1.35, blk: 0.68 } },
      bub: [{ x: 66, y: 20, w: 40, kind: 'shout', tail: 'bl', text: 'HOLDEN, GET BACK!' }] },
  ] },
  { h: 480, slant: 1, panels: [
    { id: 'p10', w: 620, shot: { t: 14.38, cam: [[3.3, 1.4, -0.2], [0.2, 1.0, 0.7], 52], ink: { gain: 2.4, speed: { k: 0.6, at: [0.62, 0.5] } } },
      sfx: [{ x: 28, y: 84, text: 'GAAAH!', s: 76, r: -5, c: 'w' }] },
    { id: 'p11', w: 410, shot: { t: 14.62, cam: [[3.7, 1.5, 0.0], [0, 1.4, 1.2], 38], ink: { gain: 2.4 } },
      sfx: [{ x: 56, y: 22, text: 'WHAM!', s: 92, r: 6, c: 'w' }] },
  ] },
  { h: 400, bleed: true, panels: [
    { id: 'p12', w: 1000, shot: { t: 15.4, cam: [[2.6, 0.75, 4.2], [-0.4, 0.4, 1.7], 46], ink: { gain: 2.4 } },
      sfx: [{ x: 70, y: 70, text: 'CLATTER', s: 82, r: -3, c: 'w' }],
      bub: [{ x: 26, y: 22, w: 24, kind: 'shout', tail: 'br', text: 'HOLDEN!' }] },
  ] },
  { h: 520, bleed: true, panels: [
    { id: 'p13', w: 1000, shot: { t: 15.42, cam: [[3.4, 0.95, -2.6], [0, 1.1, 0.1], 46], ink: { gain: 2.4, speed: { k: 1, at: [0.52, 0.5] }, bgCut: 7.4 } },
      sfx: [{ x: 76, y: 20, text: 'VWOOSH', s: 100, r: -8, c: 'k' }] },
  ] },
  { h: 440, slant: 1, panels: [
    { id: 'p14', w: 600, shot: { t: 16.62, cam: [[-0.2, 1.0, 4.4], [-2.4, 0.6, 2.0], 40], ink: { gain: 2.5 } },
      sfx: [{ x: 70, y: 18, text: 'THUD', s: 88, r: 5, c: 'w' }] },
    { id: 'p15', w: 430, shot: { t: 17.38, cam: [[-2.3, 0.95, -0.4], [-2.85, 0.45, 1.98], 30], ink: { gain: 2.8 } } },
  ] },
  { h: 1180, bleed: true, panels: [
    { id: 'p16', w: 1000, shot: { t: 18.22, cam: [[-5.2, 0.9, 2.1], [-2.8, 0.6, 1.98], 42, 0.08], ink: { impact: true, gain: 1.75, bgCut: 3.2, lw: 2.2, focus: [0.5, 0.52] } },
      sfx: [{ x: 50, y: 12, text: 'DOGOOM!!', s: 230, r: -4, c: 'k' }, { x: 52, y: 90, text: 'DOGOOM!!', s: 110, r: 3, c: 'k' }] },
  ] },
  { h: 330, bleed: true, panels: [
    { id: 'p17', w: 1000, shot: { t: 19.75, cam: { of: 'Z', dist: 2.0, az: 0, el: 30, fov: 30 }, ink: { gain: 2.6 } },
      sfx: [{ x: 14, y: 72, text: 'hhhhh...', s: 54, r: -3, c: 'w' }] },
  ] },
  { h: 400, slant: 1, panels: [
    { id: 'p18', w: 560, shot: { t: 21.3, cam: { of: 'L', dist: 2.3, az: -30, el: 8, fov: 34 }, ink: { gain: 1.5, contrast: 1.35, blk: 0.68 } },
      bub: [{ x: 70, y: 18, w: 42, kind: 'whisper', tail: 'bl', text: '...HAH. HAH.' }] },
    { id: 'p19', w: 470, shot: { t: 22.0, cam: [[1.0, 0.9, 3.7], [-0.55, 0.25, 2.83], 36], ink: { gain: 2.6 } },
      bub: [{ x: 42, y: 20, w: 52, kind: 'say', tail: 'bc', text: "...NOT BAD FOR A GUY WHO WON'T FINISH HIS DINNER." }] },
  ] },
  { h: 520, bleed: true, panels: [
    { id: 'p20', w: 1000, shot: { t: 28.9, cam: [[-1.8, 1.5, 3.9], [1.4, 1.3, -2.5], 50], ink: { gain: 2.3 } },
      bub: [{ x: 30, y: 82, w: 34, kind: 'box', text: 'SOMETHING HAD KNOWN WHERE TO COME.' }] },
  ] },
];

export const TITLE = { code: 'S1E0', name: 'UNINVITED', tag: 'DIAMONDFIRE: VEIL OF SPARKS' };
export const panelList = () => ROWS.flatMap((r) => r.panels.map((p) => ({ ...p, rowH: r.h })));
