// Manga ink post-process for the panel baker (v2: lighting-driven, figure/background split).
// Passes: L = lighting only (white Lambert + scene lights + shadows), A = flat albedo (unlit textures),
//         M = figure mask (characters white), G = normals + depth (for outlines).
// Ink shader: tone comes from L only. Figures: thick outer line, albedo posterised to paper / screentone dots / black,
// hatch only in shadow. Background: thin block edges, mostly paper, hatch only in the darkest corners.
// Options (per shot, chapter.js): gain, contrast, lw, edgeK, spacing, speed {k,at}, bgCut, bgBlack (black bg + white rim),
// impact (inverted frame: black page, white silhouettes), focus, bgShade (hatch threshold shift), dots, lift.
import * as THREE from 'three';

const gProto = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD;
    void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 mv = modelViewMatrix * vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD;
    void main(){ gl_FragColor = vec4(normalize(vN)*.5+.5, vD); }`,
});
// side-aware material per original material (so back faces of walls stay culled like in the normal render)
const sideCache = new Map();
const sided = (key, make) => (m) => { const k = key + m.side; let a = sideCache.get(k); if (!a) { a = make(m.side); sideCache.set(k, a); } return a; };
const gOf = sided('g', (side) => { const a = gProto.clone(); a.side = side; return a; });
const lightOf = sided('l', (side) => new THREE.MeshLambertMaterial({ color: 0xffffff, side }));
const blackOf = sided('k', (side) => new THREE.MeshBasicMaterial({ color: 0x000000, side }));

// per-material cached swaps for the albedo / mask passes
const albCache = new Map(), maskWhite = new Map();
function albedoOf(m) {
  if (!m.isMeshLambertMaterial && !m.isMeshStandardMaterial && !m.isMeshPhongMaterial) return m;       // basic materials are already unlit
  let a = albCache.get(m.uuid);
  if (!a) { a = new THREE.MeshBasicMaterial({ map: m.map, color: m.color, alphaTest: m.alphaTest, side: m.side, fog: false }); albCache.set(m.uuid, a); }
  return a;
}
function whiteOf(m) {
  let a = maskWhite.get(m.uuid);
  if (!a) {
    a = new THREE.MeshBasicMaterial({ map: m.map, color: 0xffffff, alphaTest: m.alphaTest || 0, side: m.side, fog: false });
    a.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = vec3(1.);'); };
    a.customProgramCacheKey = () => 'maskw';
    maskWhite.set(m.uuid, a);
  }
  return a;
}
const swap = (mesh, fn) => { const o = mesh.material; mesh.material = Array.isArray(o) ? o.map(fn) : fn(o); return o; };

const inkMat = new THREE.ShaderMaterial({
  uniforms: {
    tL: { value: null }, tA: { value: null }, tM: { value: null }, tG: { value: null }, res: { value: new THREE.Vector2(1, 1) },
    S: { value: 1 }, seed: { value: 0 }, gain: { value: 1 }, contrast: { value: 1 }, lw: { value: 2.2 }, edgeK: { value: 1 },
    dotsK: { value: 1 }, impact: { value: 0 }, speed: { value: 0 }, focus: { value: new THREE.Vector2(.5, .5) }, bgCut: { value: 1e3 },
    blk: { value: .55 }, ag: { value: 1 }, spacing: { value: 15 }, lift: { value: 0 }, bgBlack: { value: 0 }, bgShade: { value: 0 }, hasMask: { value: 1 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    precision highp float;
    uniform sampler2D tL, tA, tM, tG; uniform vec2 res, focus;
    uniform float blk, ag, S, seed, gain, contrast, lw, edgeK, dotsK, impact, speed, bgCut, spacing, lift, bgBlack, bgShade;
    varying vec2 vUv;
    float h21(vec2 p){ p = fract(p*vec2(123.34,456.21) + seed*.137); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
    vec2 U(vec2 px){ return clamp(px/res, vec2(.0005), vec2(.9995)); }
    vec4 G(vec2 px){ return texture2D(tG, U(px)); }
    float M(vec2 px){ return texture2D(tM, U(px)).r; }
    float lumOf(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
    float blurL(vec2 px, float r){
      float s = lumOf(texture2D(tL, U(px)).rgb)*.4;
      s += .15*(lumOf(texture2D(tL, U(px+vec2(r,0))).rgb)+lumOf(texture2D(tL, U(px-vec2(r,0))).rgb)+lumOf(texture2D(tL, U(px+vec2(0,r))).rgb)+lumOf(texture2D(tL, U(px-vec2(0,r))).rgb));
      return s;
    }
    float aOf(vec2 uv){ return dot(texture2D(tA, uv).rgb, vec3(.5,.42,.08)); }
    float blurA(vec2 px, float r){
      float s = aOf(U(px))*.36;
      s += .16*(aOf(U(px+vec2(r,0)))+aOf(U(px-vec2(r,0)))+aOf(U(px+vec2(0,r)))+aOf(U(px-vec2(0,r))));
      return pow(clamp(s*ag, 0., 1.), 1./2.2);
    }
    // interior lines: depth Laplacian + normal jump (geometry only, never texture)
    float edges(vec2 px, float r){
      vec4 c = G(px), a = G(px+vec2(r,0)), b = G(px-vec2(r,0)), d = G(px+vec2(0,r)), e = G(px-vec2(0,r));
      float iz = 1./c.a;
      float lap = abs(1./a.a + 1./b.a + 1./d.a + 1./e.a - 4.*iz) / iz;
      float nd = length(a.rgb-b.rgb) + length(d.rgb-e.rgb);
      return max(smoothstep(.07,.18,lap), smoothstep(.45,1.,nd)*.95);
    }
    float ring(vec2 px, float r){
      float m = 0.;
      for (int i=0;i<8;i++){ float an = float(i)*.7854; m = max(m, M(px + r*vec2(cos(an), sin(an)))); }
      return m;
    }
    // hand-drawn hatch layer: long wobbling strokes whose width tapers to nothing at both ends
    float hl(vec2 px, float ang, float sp, float thick, float id){
      vec2 dir = vec2(cos(ang), sin(ang)), nrm = vec2(-dir.y, dir.x);
      float d = dot(px, nrm), a = dot(px, dir);
      d += (vn(vec2(a*.006/S, d*.002/S + id*5.)) - .5) * 5.*S;
      float cell = floor(d/sp), f = fract(d/sp);
      float rnd = h21(vec2(cell, id*7.1));
      float seg = vn(vec2(a*.0042/S + rnd*40., cell*3.7 + id));
      float tp = smoothstep(.34, .62, seg);
      float w = thick*sp*(.75 + .5*rnd) * tp;
      float line = 1. - smoothstep(w*.5-.6, w*.5+.6, abs(f-.5)*sp);
      return line*smoothstep(.4, 1.4, w);
    }
    void main(){
      vec2 px = vUv*res; vec4 g0 = G(px);
      float m = M(px);
      bool far = g0.a >= bgCut;
      float sp = spacing*S;
      float j = (vn(px*.02/S)-.5)*.1;
      vec2 fc = (vUv-focus)*vec2(res.x/res.y, 1.); float rr = length(fc), an = atan(fc.y, fc.x);
      float ink = 0.;
      // ---- lighting -> shadow amount
      float lt = blurL(px, 2.2*S);
      lt = pow(clamp(lt*gain, 0., 1.), 1./2.2);
      lt = clamp((lt-.5)*contrast + .5 + lift, 0., 1.);
      float dk = 1. - lt;
      vec3 n = abs(g0.rgb*2.-1.);
      float a0 = (n.y>=n.x && n.y>=n.z) ? -.5236 : (n.x>n.z ? 1.0472 : 0.);
      float lwp = lw*S*(.85 + .5*vn(px*.006/S+3.1));
      if (impact > .5) {
        // inverted frame: black page, white figures with black interior lines
        float fig = m;
        float alb = blurA(px, 1.5*S);
        ink = 1. - fig;
        float inner = max(edges(px, lwp*1.3)*edgeK, smoothstep(.2,.14,alb));
        ink = max(ink, fig*inner);
        float hh = hl(px, a0, sp*.8, .3, 1.) * smoothstep(.55,.62,dk + j);
        ink = max(ink, fig*hh);
        // radial white speed lines in the black
        float aa = an*34., id = floor(aa), f = fract(aa), hr = h21(vec2(id, 9.1));
        float w = (.05 + .32*hr) * smoothstep(.1, .8, rr);
        float ln = step(abs(f-.5), w) * step(.3, hr) * smoothstep(.16 + .14*hr, .3 + .16*hr, rr);
        ink = ink * (1. - ln*(1.-fig));
      } else {
        float inFig = smoothstep(.4,.6,m);
        // --- background: thin lines, paper, hatch only in darkest corners
        float bt1 = .6 + bgShade, bt2 = .76 + bgShade, bt3 = .92 + bgShade;
        float bh = hl(px, a0, sp*1.1, .24, 1.) * smoothstep(bt1+j-.02, bt1+j+.02, dk);
        bh = max(bh, hl(px, a0+.7854, sp*1.2, .22, 2.) * smoothstep(bt2+j-.02, bt2+j+.02, dk));
        bh = max(bh, smoothstep(bt3+j-.02, bt3+j+.02, dk));
        // flat screentone where the room falls into half-light
        vec2 rp = mat2(.7071,-.7071,.7071,.7071)*px; vec2 q = fract(rp/(5.*S)) - .5;
        float bdots = step(length(q), .3*clamp((dk-.36)/.2, 0., 1.)) * dotsK * step(dk, bt1+j);
        float bgInk = max(bh, bdots);
        bgInk = max(bgInk, edges(px, lwp*.7)*edgeK*.85);
        // --- figures: albedo posterised, hatch only in shadow
        float alb = blurA(px, 1.3*S);
        float black = smoothstep(blk, blk-.1, alb);
        float mid = smoothstep(.5, .56, alb) * smoothstep(.76, .66, alb);
        vec2 q2 = fract(rp/(6.*S)) - .5;
        float tone = step(length(q2), .22) * mid * dotsK * (1.-smoothstep(.2,.3,dk)*.0);
        float f1 = hl(px, a0, sp, .3, 3.) * smoothstep(.3+j-.02, .3+j+.02, dk);
        float f2 = hl(px, a0+1.5708, sp*1.15, .26, 4.) * smoothstep(.5+j-.02, .5+j+.02, dk);
        float f3 = smoothstep(.82+j-.02, .82+j+.02, dk);
        float figInk = max(max(f1, f2), max(f3, max(tone, black)));
        figInk = max(figInk, edges(px, lwp*1.1)*edgeK);
        // outer silhouette line (about 2x interior weight), drawn just outside the mask
        float ow = lwp*2.2;
        float outer = (1.-inFig) * step(.5, ring(px, ow));
        float outerIn = inFig * (1. - step(.5, min(min(M(px+vec2(ow*.6,0.)), M(px-vec2(ow*.6,0.))), min(M(px+vec2(0.,ow*.6)), M(px-vec2(0.,ow*.6))))));
        float sil = max(outer, outerIn);
        ink = mix(bgInk, figInk, inFig);
        ink = max(ink, sil);
        if (bgBlack > .5) {
          float halo = (1.-inFig) * (1.-sil) * step(.5, ring(px, ow + 5.5*S));
          ink = mix(1., figInk, inFig);
          ink = max(ink, sil);
          ink = ink * (1. - halo);
        }
        if (far) ink = bgBlack > .5 ? 1. : 0.;
        if (speed > .01) {
          float aa = an*(26.+speed*14.), id = floor(aa), f = fract(aa);
          float hh = h21(vec2(id, 3.3)), w = (.04 + .4*hh) * smoothstep(.12, .9, rr) * (.5+speed);
          float ln = step(abs(f-.5), w) * step(.35, hh) * smoothstep(.2 + .12*hh, .3 + .12*hh, rr);
          ink = max(ink * (1. - ln*(1.-inFig)*0.), ln*(1.-inFig));
        }
      }
      float paperN = .955 + .045*h21(px/(1.5*S)+11.) - .03*vn(px*.01/S);
      vec3 paper = vec3(.953,.941,.905)*paperN;
      vec3 inkC = vec3(.045,.045,.055);
      float cov = clamp(ink*(.94 + .06*h21(px*.7)), 0., 1.);
      gl_FragColor = vec4(mix(paper, inkC, cov), 1.);
    }`,
  depthTest: false, depthWrite: false,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), inkMat); quad.frustumCulled = false;
const quadScene = new THREE.Scene(); quadScene.add(quad);
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

let rt = null;
function targets(w, h) {
  if (rt && rt.L.width === w && rt.L.height === h) return;
  if (rt) Object.values(rt).forEach((t) => t.dispose());
  const mk = (samples, nearest) => new THREE.WebGLRenderTarget(w, h, { samples, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, ...(nearest ? { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter } : {}) });
  rt = { L: mk(4), A: mk(4), M: mk(4), G: mk(0, true) };
}

// Renders scene/camera (already posed) to the renderer's canvas as ink. `o` = per-shot options, S = bake px / design px,
// o.figures = Object3D roots of the characters (for the mask).
export function inkRender(renderer, scene, camera, w, h, S, o = {}) {
  targets(w, h);
  renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  const cc = new THREE.Color(); renderer.getClearColor(cc); const ca = renderer.getClearAlpha();
  const fog = scene.fog; scene.fog = null;
  const hidden = [], meshes = [], figSet = new Set();
  scene.traverse((m) => { if (m.isInstancedMesh && m.visible) { m.visible = false; hidden.push(m); } else if (m.isMesh && m.visible) meshes.push(m); });
  (o.figures || []).forEach((r) => r.traverse((m) => figSet.add(m)));
  const pass = (target, clear, clearA = 1) => { renderer.setRenderTarget(target); renderer.setClearColor(clear, clearA); renderer.clear(); renderer.render(scene, camera); };
  // L: lighting only
  let saved = meshes.map((m) => swap(m, lightOf)); pass(rt.L, 0x000000); meshes.forEach((m, i) => { m.material = saved[i]; });
  saved = meshes.map((m) => swap(m, gOf)); pass(rt.G, 0x8080ff, 60); meshes.forEach((m, i) => { m.material = saved[i]; });
  // A: albedo, M: mask (swap materials per mesh)
  saved = meshes.map((m) => swap(m, albedoOf)); pass(rt.A, 0xffffff); meshes.forEach((m, i) => { m.material = saved[i]; });
  saved = meshes.map((m) => swap(m, figSet.has(m) ? whiteOf : blackOf)); pass(rt.M, 0x000000); meshes.forEach((m, i) => { m.material = saved[i]; });
  hidden.forEach((m) => { m.visible = true; }); scene.fog = fog;
  renderer.setClearColor(cc, ca);
  const u = inkMat.uniforms;
  u.tL.value = rt.L.texture; u.tA.value = rt.A.texture; u.tM.value = rt.M.texture; u.tG.value = rt.G.texture; u.res.value.set(w, h); u.S.value = S;
  u.seed.value = o.seed ?? 1; u.gain.value = o.gain ?? 1; u.contrast.value = o.contrast ?? 1.2; u.lw.value = o.lw ?? 2.2; u.edgeK.value = o.edgeK ?? 1;
  u.dotsK.value = o.dots ?? 1; u.impact.value = o.impact ? 1 : 0; u.speed.value = o.speed ? o.speed.k : 0; u.focus.value.set(...(o.speed?.at ?? o.focus ?? [.5, .5]));
  u.bgCut.value = o.bgCut ?? 1e3; u.spacing.value = o.spacing ?? 15; u.lift.value = o.lift ?? 0; u.bgBlack.value = o.bgBlack ? 1 : 0; u.bgShade.value = o.bgShade ?? 0; u.ag.value = o.ag ?? 1; u.blk.value = o.blk ?? .55;
  renderer.setRenderTarget(null); renderer.render(quadScene, quadCam);
}
