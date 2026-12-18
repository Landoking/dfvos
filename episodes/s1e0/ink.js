// Manga ink post-process for the panel baker.
// Pass 1: lit colour (linear). Pass 2: G-buffer (world normal rgb, view depth a). Pass 3: ink shader:
//   wobbling edge lines (depth Laplacian + normal gradient), tone-band hatching whose line direction depends on the
//   face normal (horizontal -> +vertical -> +diagonal / -> +diagonal \ -> solid black), screentone dots, paper grain.
import * as THREE from 'three';

const gMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD;
    void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 mv = modelViewMatrix * vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD;
    void main(){ gl_FragColor = vec4(normalize(vN)*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});

const inkMat = new THREE.ShaderMaterial({
  uniforms: {
    tC: { value: null }, tG: { value: null }, res: { value: new THREE.Vector2(1, 1) },
    S: { value: 1 }, seed: { value: 0 }, gain: { value: 2 }, contrast: { value: 1.15 }, lw: { value: 1.4 }, edgeK: { value: 1 },
    dotsK: { value: 1 }, impact: { value: 0 }, speed: { value: 0 }, focus: { value: new THREE.Vector2(.5, .5) }, bgCut: { value: 1e3 },
    silh: { value: 2 }, spacing: { value: 9 }, lift: { value: 0 }, bgBlack: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    precision highp float;
    uniform sampler2D tC, tG; uniform vec2 res, focus;
    uniform float S, seed, gain, contrast, lw, edgeK, dotsK, impact, speed, bgCut, silh, spacing, lift, bgBlack;
    varying vec2 vUv;
    float h21(vec2 p){ p = fract(p*vec2(123.34,456.21) + seed*.137); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
    vec4 G(vec2 px){ return texture2D(tG, clamp(px/res, vec2(.0005), vec2(.9995))); }

    float edges(vec2 px){
      vec2 wob = (vec2(vn(px*.011/S), vn(px*.011/S+17.3)) - .5) * 5.*S;
      vec2 p = px + wob;
      float r = lw*S*(.8 + .9*vn(px*.006/S+3.1)) * (1. + impact*.9);
      vec4 c = G(p), a = G(p+vec2(r,0)), b = G(p-vec2(r,0)), d = G(p+vec2(0,r)), e = G(p-vec2(0,r));
      float iz = 1./c.a;
      float lap = abs(1./a.a + 1./b.a + 1./d.a + 1./e.a - 4.*iz) / iz;
      float nd = length(a.rgb-b.rgb) + length(d.rgb-e.rgb);
      return max(smoothstep(.06,.16,lap), smoothstep(.4,.95,nd)*.95);
    }
    // one hatch layer: slightly wavy parallel strokes of varying weight, broken into separate strokes
    float hl(vec2 px, float ang, float sp, float thick, float id, float gapT){
      vec2 dir = vec2(cos(ang), sin(ang)), nrm = vec2(-dir.y, dir.x);
      float d = dot(px, nrm), a = dot(px, dir);
      d += (vn(vec2(a*.011/S, d*.0015/S + id*5.)) - .5) * 3.4*S;
      float cell = floor(d/sp), f = fract(d/sp);
      float rnd = h21(vec2(cell, id*7.1));
      float w = thick*sp*(.65 + .7*rnd) * (.7 + .6*vn(vec2(a*.02/S, cell*1.7+id)));
      float line = 1. - smoothstep(w*.5-.5, w*.5+.5, abs(f-.5)*sp);
      float brk = smoothstep(gapT, gapT+.08, vn(vec2(a*.016/S + rnd*40., cell*3.7 + id)));
      return line*brk;
    }
    void main(){
      vec2 px = vUv*res; vec4 g0 = G(px);
      // tone from a small blur so texture detail reads as shading, not noise
      vec2 bo = 1.7*S/res; vec3 col = texture2D(tC, vUv).rgb*.28;
      col += (texture2D(tC, vUv+vec2(bo.x,0)).rgb + texture2D(tC, vUv-vec2(bo.x,0)).rgb + texture2D(tC, vUv+vec2(0,bo.y)).rgb + texture2D(tC, vUv-vec2(0,bo.y)).rgb)*.14
           + (texture2D(tC, vUv+bo).rgb + texture2D(tC, vUv-bo).rgb + texture2D(tC, vUv+vec2(bo.x,-bo.y)).rgb + texture2D(tC, vUv+vec2(-bo.x,bo.y)).rgb)*.04;
      float lum = dot(col, vec3(.2126,.7152,.0722));
      float L = pow(clamp(lum*gain, 0., 1.), 1./2.2);
      L = clamp((L-.5)*contrast + .5 + lift, 0., 1.);
      float dk = 1. - L; dk = pow(clamp((dk-.12)/.88, 0., 1.), 1.5);
      float j = (vn(px*.03/S)-.5)*.12 + (h21(floor(px/(2.*S)))-.5)*.05;
      bool far = g0.a >= bgCut;
      vec3 n = abs(g0.rgb*2.-1.);
      float a0 = (n.y>=n.x && n.y>=n.z) ? -.5236 : (n.x>n.z ? 1.0472 : 0.);
      float sp = spacing*S;
      float ink = 0.;
      if (impact > .5) {
        ink = smoothstep(.46,.5, dk + j*.5);
      } else {
        float t1=.2, t2=.4, t3=.58, t4=.74, ts=.9;
        float l1 = hl(px, a0, sp, .26, 1., .24);
        float l2 = hl(px, a0+1.5708, sp*1.2, .22, 2., .16);
        float l3 = hl(px, a0+.7854, sp*1.05, .22, 3., .1);
        float l4 = hl(px, a0-.7854, sp*1.1, .22, 4., .06);
        ink = max(ink, l1*smoothstep(t1+j-.02, t1+j+.02, dk));
        ink = max(ink, l2*smoothstep(t2+j-.02, t2+j+.02, dk));
        ink = max(ink, l3*smoothstep(t3+j-.02, t3+j+.02, dk));
        ink = max(ink, l4*smoothstep(t4+j-.02, t4+j+.02, dk));
        ink = max(ink, smoothstep(ts+j-.02, ts+j+.02, dk));
        // screentone dots in the lightest band
        vec2 rp = mat2(.7071,-.7071,.7071,.7071)*px; vec2 q = fract(rp/(3.6*S)) - .5;
        float rad = .5*sqrt(clamp((dk-.05)/(t1-.05), 0., 1.));
        ink = max(ink, step(length(q), rad*.95) * step(dk, t1+j) * dotsK);
        if (silh < 1.5) ink = max(ink, smoothstep(silh-.02, silh+.02, dk + j*.4));
      }
      ink = max(ink, edges(px) * edgeK);
      // background wipe + radial speed lines / impact burst
      vec2 fc = (vUv-focus)*vec2(res.x/res.y, 1.); float rr = length(fc), an = atan(fc.y, fc.x);
      if (far) ink = bgBlack > .5 ? 1. : 0.;
      if (speed > .01) {
        float aa = an*(26.+speed*14.), id = floor(aa), f = fract(aa);
        float hh = h21(vec2(id, 3.3)), w = (.04 + .4*hh) * smoothstep(.12, .9, rr) * (.5+speed);
        float ln = step(abs(f-.5), w) * step(.35, hh) * smoothstep(.2 + .12*hh, .3 + .12*hh, rr);
        ink = max(ink * (1. - ln*.0), ln);
      }
      if (impact > .5 && far) {
        float aa = an*28., id = floor(aa), f = fract(aa);
        float hh = h21(vec2(id, 9.1));
        float blk = step(.45, hh) * step(abs(f-.5), .12 + .35*hh) ;
        ink = max(blk * smoothstep(.1,.35,rr), step(abs(f-.5), .02)*step(.3,hh));
      }
      float paperN = .94 + .06*h21(px/(1.5*S)+11.) - .04*vn(px*.01/S);
      vec3 paper = vec3(.949,.937,.902)*paperN;
      vec3 inkC = vec3(.045,.045,.055);
      float cov = clamp(ink*(.93 + .07*h21(px*.7)), 0., 1.);
      gl_FragColor = vec4(mix(paper, inkC, cov), 1.);
    }`,
  depthTest: false, depthWrite: false,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), inkMat); quad.frustumCulled = false;
const quadScene = new THREE.Scene(); quadScene.add(quad);
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

let rtC = null, rtG = null;
function targets(w, h) {
  if (rtC && rtC.width === w && rtC.height === h) return;
  rtC?.dispose(); rtG?.dispose();
  rtC = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace });
  rtG = new THREE.WebGLRenderTarget(w, h, { samples: 0, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
}

// Renders scene/camera (already posed) to the renderer's canvas as ink. `o` = per-shot options, S = bake px / design px.
export function inkRender(renderer, scene, camera, w, h, S, o = {}) {
  targets(w, h);
  renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  const cc = new THREE.Color(); renderer.getClearColor(cc); const ca = renderer.getClearAlpha();
  renderer.setRenderTarget(rtC); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  const hidden = [];
  scene.traverse((m) => { if (m.isInstancedMesh && m.visible) { m.visible = false; hidden.push(m); } });
  scene.overrideMaterial = gMat; const fog = scene.fog; scene.fog = null;
  renderer.setRenderTarget(rtG); renderer.setClearColor(0x8080ff, 60); renderer.clear(); renderer.render(scene, camera);
  scene.overrideMaterial = null; scene.fog = fog; hidden.forEach((m) => { m.visible = true; });
  renderer.setClearColor(cc, ca);
  const u = inkMat.uniforms;
  u.tC.value = rtC.texture; u.tG.value = rtG.texture; u.res.value.set(w, h); u.S.value = S;
  u.seed.value = o.seed ?? 1; u.gain.value = (o.gain ?? 2) * 1.9; u.contrast.value = o.contrast ?? 1.15; u.lw.value = o.lw ?? 1.4; u.edgeK.value = o.edgeK ?? 1;
  u.dotsK.value = o.dots ?? 1; u.impact.value = o.impact ? 1 : 0; u.speed.value = o.speed ? o.speed.k : 0; u.focus.value.set(...(o.speed?.at ?? o.focus ?? [.5, .5]));
  u.bgCut.value = o.bgCut ?? 1e3; u.silh.value = o.silh ?? 2; u.spacing.value = o.spacing ?? 9; u.lift.value = o.lift ?? 0; u.bgBlack.value = o.bgBlack ? 1 : 0;
  renderer.setRenderTarget(null); renderer.render(quadScene, quadCam);
}
