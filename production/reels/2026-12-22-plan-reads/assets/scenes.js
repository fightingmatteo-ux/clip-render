// 3D diagrams for the plan reads: a jointed figure and a few props, drawn as a pure function of time (no clocks,
// no random), so any frame can be rendered on its own. createStage(canvas, W, H).render(name, opts, s, marks)
// draws scene `name` at scene time `s` (seconds) and returns the labels to place over it: [{text, x, y, side, on}].
import * as THREE from "./lib/three.module.min.js";

const BONE = new THREE.Color(0xece8e1), RED = new THREE.Color(0xe8112d), STEEL = 0x9a9da4, DARK = 0x26262b;
const Y = new THREE.Vector3(0, 1, 0);
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const out = (x) => 1 - Math.pow(1 - clamp01(x), 3);

// The figure faces +x; its right side is +z. Metres, feet on y = 0.
const STANCE = {
  pelvis: v(0, 0.95, 0), hipL: v(0.06, 0.93, -0.11), hipR: v(-0.06, 0.93, 0.11),
  kneeL: v(0.22, 0.5, -0.14), footL: v(0.28, 0.05, -0.14), kneeR: v(-0.2, 0.5, 0.16), footR: v(-0.38, 0.06, 0.18),
  chest: v(0.02, 1.38, 0), neck: v(0.03, 1.5, 0), head: v(0.06, 1.64, 0),
  shL: v(0.1, 1.42, -0.17), shR: v(-0.06, 1.42, 0.17),
  elL: v(0.22, 1.2, -0.2), handL: v(0.36, 1.42, -0.14), elR: v(0.02, 1.18, 0.22), handR: v(0.12, 1.45, 0.12),
};
const CROSS = {
  pelvis: v(0.06, 0.93, 0), hipL: v(0.02, 0.92, -0.12), hipR: v(0.13, 0.92, 0.09),
  kneeL: v(0.24, 0.5, -0.14), footL: v(0.28, 0.05, -0.14), kneeR: v(-0.06, 0.48, 0.09), footR: v(-0.36, 0.1, 0.15),
  chest: v(0.12, 1.36, 0), neck: v(0.15, 1.48, -0.01), head: v(0.19, 1.61, -0.02),
  shL: v(0.02, 1.41, -0.19), shR: v(0.27, 1.4, 0.11),
  elL: v(0.1, 1.2, -0.24), handL: v(0.2, 1.45, -0.16), elR: v(0.57, 1.41, 0.07), handR: v(0.88, 1.42, 0.03),
};
const JAB_R = { elR: v(0.3, 1.4, 0.18), handR: v(0.6, 1.42, 0.15) };
const JAB_L = { elL: v(0.44, 1.4, -0.16), handL: v(0.7, 1.42, -0.13) };
const PART = { // which stage of the punch moves each joint
  footR: "legs", kneeR: "legs", footL: "legs", kneeL: "legs", pelvis: "hips", hipL: "hips", hipR: "hips",
  chest: "torso", neck: "torso", head: "torso", shL: "torso", shR: "torso", elL: "torso", handL: "torso", elR: "arm", handR: "arm",
};
const BONES = [
  ["footL", "kneeL", 0.052, "legL"], ["kneeL", "hipL", 0.068, "legL"], ["footR", "kneeR", 0.052, "legR"], ["kneeR", "hipR", 0.068, "legR"],
  ["hipL", "hipR", 0.085, "hips"], ["pelvis", "chest", 0.125, "torso"], ["shL", "shR", 0.07, "torso"], ["chest", "neck", 0.05, "torso"],
  ["shL", "elL", 0.048, "armL"], ["elL", "handL", 0.043, "armL"], ["shR", "elR", 0.048, "armR"], ["elR", "handR", 0.043, "armR"],
];
const JOINTS = { kneeL: [0.06, "legL"], kneeR: [0.06, "legR"], hipL: [0.085, "hips"], hipR: [0.085, "hips"], pelvis: [0.11, "hips"],
  chest: [0.135, "torso"], shL: [0.075, "torso"], shR: [0.075, "torso"], elL: [0.052, "armL"], elR: [0.052, "armR"], head: [0.115, "head"] };

class Figure {
  constructor(scene, { gloves = true } = {}) {
    this.mats = {};
    for (const g of ["legL", "legR", "hips", "torso", "armL", "armR", "head", "gloveL", "gloveR", "footL", "footR"])
      this.mats[g] = new THREE.MeshStandardMaterial({ color: BONE.clone(), roughness: 0.55, metalness: 0.05 });
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 20), sph = new THREE.SphereGeometry(1, 24, 16);
    this.bones = BONES.map(([a, b, r, g]) => { const m = new THREE.Mesh(cyl, this.mats[g]); scene.add(m); return { a, b, r, m }; });
    this.joints = Object.entries(JOINTS).map(([j, [r, g]]) => { const m = new THREE.Mesh(sph, this.mats[g]); m.scale.setScalar(r); scene.add(m); return { j, m }; });
    for (const s of ["L", "R"]) {
      const hand = new THREE.Mesh(sph, this.mats["glove" + s]); hand.scale.setScalar(gloves ? 0.088 : 0.055); scene.add(hand);
      const foot = new THREE.Mesh(sph, this.mats["foot" + s]); foot.scale.set(0.12, 0.05, 0.06); scene.add(foot);
      this.joints.push({ j: "hand" + s, m: hand }, { j: "foot" + s, m: foot, foot: true });
    }
    if (gloves) { this.glow("gloveL", 1); this.glow("gloveR", 1); }
  }
  glow(group, k) {
    const m = this.mats[group];
    m.color.lerpColors(BONE, RED, clamp01(k));
    m.emissive.copy(RED).multiplyScalar(0.55 * clamp01(k));
  }
  set(pose) {
    this.pose = pose;
    for (const { a, b, r, m } of this.bones) {
      const d = pose[b].clone().sub(pose[a]), len = d.length();
      m.position.copy(pose[a]).addScaledVector(d, 0.5);
      m.scale.set(r, len, r);
      m.quaternion.setFromUnitVectors(Y, d.normalize());
    }
    for (const { j, m, foot } of this.joints) { m.position.copy(pose[j]); if (foot) m.position.x += 0.05; }
  }
}
const mix = (A, B, k) => { const o = {}; for (const j in A) o[j] = A[j].clone().lerp(B[j] || A[j], typeof k === "function" ? k(j) : k); return o; };

function blob(scene, x, z, r) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,0.75)"); grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.005, z); m.scale.set(r * 2.2, r * 1.5, 1); scene.add(m); return m;
}
function base(W, H) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1a22, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(2.5, 4, 3.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff5a6e, 1.1); rim.position.set(-3, 2.5, -3); scene.add(rim);
  const grid = new THREE.GridHelper(10, 20, 0x3a3a42, 0x202026); grid.material.transparent = true; grid.material.opacity = 0.9; scene.add(grid);
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 60);
  return { scene, camera };
}
function aim(camera, W, H, target, dist, az, lift, opts) {
  camera.position.set(target.x + Math.sin(az) * dist, target.y + lift, target.z + Math.cos(az) * dist);
  camera.lookAt(target);
  const [dx, dy] = opts.shift || [0, 0];
  camera.setViewOffset(W, H, -dx, -dy, W, H);
  camera.updateMatrixWorld(); camera.updateProjectionMatrix();
}
function ring(scene) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 56), new THREE.MeshBasicMaterial({ color: 0xe8112d, transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false }));
  scene.add(m); return m;
}
function impact(r, camera, at, k, size) {      // k: 0..1 since the hit
  r.visible = k > 0 && k < 1;
  r.position.copy(at); r.quaternion.copy(camera.quaternion);
  r.scale.setScalar(0.04 + out(k) * size); r.material.opacity = (1 - k) * 0.95;
}

const SCENES = {
  // one slow punch, lit up in the order the words name it: marks.a (first label), marks.b (second label)
  chain(W, H, opts) {
    const { scene, camera } = base(W, H), fig = new Figure(scene);
    blob(scene, 0, 0, 0.55);
    const r1 = ring(scene), r2 = ring(scene);
    const az0 = opts.cam === "front" ? 0.95 : 0.3;
    return { scene, camera, draw: (s, marks) => {
      const a = marks.a ?? 0.8, b = marks.b ?? a + 1.2, hit = b + 0.42;
      const stage = { legs: ease((s - a) / 0.5) * 0.45 + ease((s - b + 0.05) / 0.3) * 0.55, hips: ease((s - b + 0.05) / 0.32), torso: ease((s - b - 0.08) / 0.3), arm: out((s - b - 0.2) / 0.22) };
      const pose = mix(STANCE, CROSS, (j) => stage[PART[j]]);
      const bob = Math.sin(s * 5.2) * 0.012 * (1 - stage.hips);
      for (const j in pose) if (!j.startsWith("foot")) pose[j].y += bob;
      fig.set(pose);
      fig.glow("legR", ease((s - a) / 0.25)); fig.glow("footR", ease((s - a) / 0.25));
      fig.glow("hips", ease((s - b) / 0.22)); fig.glow("torso", ease((s - b - 0.12) / 0.22) * 0.85); fig.glow("armR", ease((s - b - 0.22) / 0.18));
      aim(camera, W, H, v(0.22, 0.9, 0), opts.dist || 5.6, az0 + 0.05 * s, 0.45, opts);
      impact(r1, camera, pose.handR, (s - hit) / 0.55, 0.62); impact(r2, camera, pose.handR, (s - hit - 0.12) / 0.6, 0.95);
      return (opts.labels || []).map(([text, , joint], i) => ({ text, at: pose[joint], side: "l", on: s >= (i ? b : a) }));
    } };
  },
  // arm punches with a body that never moves
  arms(W, H, opts) {
    const { scene, camera } = base(W, H), fig = new Figure(scene);
    blob(scene, 0, 0, 0.55);
    const r1 = ring(scene);
    let bag = null;
    if (opts.bag) {
      bag = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 1.0, 28), new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.7 }));
      body.position.y = -1.15; bag.add(body);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 8), new THREE.MeshStandardMaterial({ color: STEEL }));
      rope.position.y = -0.325; bag.add(rope);
      bag.position.set(0.93, 2.45, 0.02); scene.add(bag); blob(scene, 0.93, 0, 0.3);
    }
    fig.glow("armL", 1); fig.glow("armR", 1);
    const az0 = opts.cam === "front" ? 0.9 : 0.3, P = 0.84;
    return { scene, camera, draw: (s, marks) => {
      const ph = (s % P) / P;
      const kr = Math.pow(Math.sin(Math.PI * clamp01(ph / 0.5)), 2), kl = Math.pow(Math.sin(Math.PI * clamp01((ph - 0.5) / 0.5)), 2);
      const pose = mix(mix(STANCE, { ...STANCE, ...JAB_R }, kr), { ...STANCE, ...JAB_L }, (j) => (j === "elL" || j === "handL" ? kl : 0));
      fig.set(pose);
      const hand = ph < 0.5 ? pose.handR : pose.handL, since = ((ph < 0.5 ? ph : ph - 0.5) - 0.25) * P;
      impact(r1, camera, hand, since / 0.3, 0.2);
      if (bag) bag.rotation.z = -0.018 * Math.exp(-((s % (P / 2)) * 6)) ;
      aim(camera, W, H, v(opts.bag ? 0.38 : 0.2, 0.9, 0), opts.dist || 5.6, az0 + 0.05 * s, 0.45, opts);
      return opts.label ? [{ text: opts.label, at: pose.chest, side: opts.stamp || "u", on: s >= (marks.a ?? 0.6), big: true }] : [];
    } };
  },
  // a figure on a bench, pressing
  bench(W, H, opts) {
    const { scene, camera } = base(W, H), fig = new Figure(scene, { gloves: false });
    blob(scene, -0.05, 0, 0.8);
    const steel = new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.3, metalness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.6 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.09, 0.3), dark); pad.position.set(0.08, 0.415, 0); scene.add(pad);
    for (const x of [0.6, -0.42]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.37, 0.34), steel); leg.position.set(x, 0.185, 0); scene.add(leg); }
    const bar = barbell(scene, steel, dark);
    return { scene, camera, draw: (s, marks) => {
      const yb = 0.74 + 0.36 * (0.5 - 0.5 * Math.cos((2 * Math.PI * s) / 1.5)), k = (yb - 0.74) / 0.36;
      const pose = {   // lying along x, head at +x so the bar sits on the right of the picture
        pelvis: v(-0.25, 0.56, 0), hipL: v(-0.25, 0.55, 0.11), hipR: v(-0.25, 0.55, -0.11), chest: v(0.25, 0.6, 0), neck: v(0.38, 0.59, 0), head: v(0.52, 0.59, 0),
        shL: v(0.27, 0.59, 0.2), shR: v(0.27, 0.59, -0.2), kneeL: v(-0.64, 0.56, 0.15), kneeR: v(-0.64, 0.56, -0.15), footL: v(-0.7, 0.05, 0.17), footR: v(-0.7, 0.05, -0.17),
        elL: v(0.26, 0.43 + 0.43 * k, 0.4 - 0.12 * k), elR: v(0.26, 0.43 + 0.43 * k, -0.4 + 0.12 * k), handL: v(0.27, yb, 0.33), handR: v(0.27, yb, -0.33),
      };
      fig.set(pose); bar.position.set(0.27, yb, 0);
      for (const j of fig.joints) if (j.foot) j.m.position.x -= 0.1;
      aim(camera, W, H, v(0, 0.62, 0), opts.dist || 5.2, -0.62 - 0.05 * s, 0.75, opts);
      return opts.label ? [{ text: opts.label, at: v(0.27, 1.34, 0), side: opts.stamp || "u", on: s >= (marks.a ?? 1), big: true }] : [];
    } };
  },
  // the bar on its own, turning
  barbell(W, H, opts) {
    const { scene, camera } = base(W, H);
    blob(scene, 0, 0, 0.9);
    const steel = new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.3, metalness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.6 });
    const spin = new THREE.Group(); scene.add(spin);
    const bar = barbell(spin, steel, dark);
    return { scene, camera, draw: (s, marks) => {
      spin.rotation.y = 0.5 + s * 0.7; bar.position.set(0, 0.62 + 0.03 * Math.sin(s * 2.1), 0); bar.rotation.x = s * 1.4;
      aim(camera, W, H, v(0, 0.55, 0), opts.dist || 4.8, 0.2, 0.55, opts);
      return opts.label ? [{ text: opts.label, at: v(0, 1.02, 0), side: opts.stamp || "u", on: s >= (marks.a ?? 1), big: true }] : [];
    } };
  },
};
function barbell(parent, steel, dark) {
  const g = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.9, 16), steel); rod.rotation.x = Math.PI / 2; g.add(rod);
  for (const s of [-1, 1]) for (const [z, r, w, red] of [[0.62, 0.225, 0.05, true], [0.69, 0.225, 0.05, false], [0.75, 0.16, 0.04, false]]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 36), red ? new THREE.MeshStandardMaterial({ color: 0xe8112d, roughness: 0.5 }) : dark);
    plate.rotation.x = Math.PI / 2; plate.position.z = s * z; g.add(plate);
  }
  parent.add(g); return g;
}

export function createStage(canvas, W, H) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setClearColor(0x000000, 0);
  const cache = new Map(), p = new THREE.Vector3();
  return {
    render(name, opts, s, marks) {
      const key = name + JSON.stringify(opts);
      if (!cache.has(key)) cache.set(key, SCENES[name](W, H, opts));
      const { draw, scene, camera } = cache.get(key);
      const labels = draw(s, marks || {});
      renderer.render(scene, camera);
      return labels.map((l) => { p.copy(l.at).project(camera); return { text: l.text, side: l.side, on: l.on, big: !!l.big, x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H }; });
    },
  };
}
