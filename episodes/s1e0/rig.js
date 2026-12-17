// Minecraft player model (64x64 skin, classic 4px arms). 1 unit = 1 block = 16 skin pixels.
import * as THREE from 'three';

const S = 1 / 16;

// Box with Minecraft skin UVs. (u,v) = top-left of the part's UV block in the skin, w/h/d in pixels.
// y0/fh: the box shows only the slice [y0, y0+h) of a part that is fh px tall (limbs are two stacked boxes, jointed at knee/elbow).
function skinBox(w, h, d, u, v, inflate = 0, y0 = 0) {
  const g = new THREE.BoxGeometry((w + inflate * 2) * S, (h + inflate * 2) * S, (d + inflate * 2) * S);
  const uv = g.attributes.uv;
  // three.js face order: +x, -x, +y, -y, +z, -z. Character faces +z, so -x is its right side.
  const faces = [
    [u + d + w, v + d + y0, d, h], // +x  (character's left)
    [u,         v + d + y0, d, h], // -x  (character's right)
    [u + d,     v,     w, d], // +y  top
    [u + d + w, v,     w, d], // -y  bottom
    [u + d,     v + d + y0, w, h], // +z  front
    [u + d * 2 + w, v + d + y0, w, h], // -z back
  ];
  faces.forEach(([x, y, fw, fh], i) => {
    const u0 = x / 64, u1 = (x + fw) / 64, vt = 1 - y / 64, vb = 1 - (y + fh) / 64;
    const o = i * 4;
    uv.setXY(o, u0, vt); uv.setXY(o + 1, u1, vt); uv.setXY(o + 2, u0, vb); uv.setXY(o + 3, u1, vb);
  });
  uv.needsUpdate = true;
  return g;
}

export function loadSkin(url) {
  const tex = new THREE.TextureLoader().load(url);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// part: [w,h,d, baseUV, overlayUV, pivot offset of box centre from the joint]
export function makePlayer(skinTex) {
  const mats = [];
  const mk = (overlay) => {
    const m = new THREE.MeshLambertMaterial({
      map: skinTex, alphaTest: 0.5, transparent: false,
      emissive: new THREE.Color(0, 0, 0),
    });
    if (overlay) m.side = THREE.DoubleSide;
    mats.push(m);
    return m;
  };
  const baseMat = mk(false), overMat = mk(true);

  const part = (w, h, d, b, o, cy, y0 = 0) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(skinBox(w, h, d, b[0], b[1], 0, y0), baseMat);
    const over = new THREE.Mesh(skinBox(w, h, d, o[0], o[1], 0.5, y0), overMat);
    for (const m of [base, over]) { m.castShadow = true; m.receiveShadow = true; m.position.y = cy * S; g.add(m); }
    return g;
  };

  // heading (world yaw+position) > root (pitch/twist/roll at the hips) > upper (torso lean/twist) + legs
  const heading = new THREE.Group();
  const root = new THREE.Group();
  root.rotation.order = 'XYZ';
  heading.add(root);
  const upper = new THREE.Group();
  upper.rotation.order = 'YXZ';
  root.add(upper);
  const body = part(8, 12, 4, [16, 16], [16, 32], 6);
  upper.add(body);
  const neck = new THREE.Group(); neck.position.set(0, 12 * S, 0); neck.rotation.order = 'YXZ'; upper.add(neck);
  neck.add(part(8, 8, 8, [0, 0], [32, 0], 4));
  // limbs: shoulder/hip group > upper half + joint group (elbow/knee, rotation.x) > lower half
  const limb = (x, y, parent, b, o, ya) => {
    const j = new THREE.Group(); j.position.set(x * S, y * S, 0); parent.add(j);
    j.add(part(4, 6, 4, b, o, -3, 0));
    const k = new THREE.Group(); k.position.y = -6 * S; j.add(k);
    k.add(part(4, 6, 4, b, o, -3, 6));
    return [j, k];
  };
  const [armR, elbowR] = limb(-6, 10, upper, [40, 16], [40, 32]);
  const [armL, elbowL] = limb(6, 10, upper, [32, 48], [48, 48]);
  const [legR, kneeR] = limb(-2, 0, root, [0, 16], [0, 32]);
  const [legL, kneeL] = limb(2, 0, root, [16, 48], [0, 48]);

  return { heading, root, upper, body, neck, armR, armL, elbowR, elbowL, legR, legL, kneeR, kneeL, mats };
}
