// 3D diagrams for the plan reads: a jointed figure and a few props on a TRANSPARENT background, floating over the
// footage. Drawn as a pure function of time (no clocks, no random), so any frame can be rendered on its own.
// createStage(canvas, W, H).render(name, opts, s, marks) draws scene `name` at scene time `s` (seconds) and returns
// the labels to place over it: [{text, x, y, side, on}].
// opts.at = [x, floorY, pxPerMetre]: where the scene stands on the canvas and how big. opts.mirror: seen from the
// other side, so the figure faces left. opts.side: which side of a joint its label sits ("l" or "r").
import * as THREE from "./lib/three.module.min.js";

const INK = new THREE.Color(0x24242b), RED = new THREE.Color(0xe8112d), STEEL = 0xa9acb3, DARK = 0x3b3b44;
const Y = new THREE.Vector3(0, 1, 0), TAN = Math.tan((15 * Math.PI) / 180);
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
const STAND = {
  pelvis: v(0, 0.95, 0), hipL: v(0, 0.93, -0.1), hipR: v(0, 0.93, 0.1), kneeL: v(0.02, 0.5, -0.12), kneeR: v(0.02, 0.5, 0.12),
  footL: v(0, 0.05, -0.13), footR: v(0, 0.05, 0.13), chest: v(0, 1.38, 0), neck: v(0, 1.5, 0), head: v(0.02, 1.64, 0),
  shL: v(0, 1.42, -0.2), shR: v(0, 1.42, 0.2), elL: v(-0.02, 1.13, -0.23), elR: v(-0.02, 1.13, 0.23), handL: v(0.1, 0.88, -0.24), handR: v(0.1, 0.88, 0.24),
};
const GUARD = { ...STANCE, elL: v(0.2, 1.22, -0.17), handL: v(0.2, 1.53, -0.1), elR: v(0.08, 1.2, 0.2), handR: v(0.13, 1.53, 0.11) };
const DROP = { ...STANCE, elL: v(0.12, 1.13, -0.24), handL: v(0.3, 1.02, -0.16), elR: v(0.0, 1.12, 0.25), handR: v(0.22, 1.02, 0.16) };
const GASSED = {
  pelvis: v(-0.1, 0.9, 0), hipL: v(-0.1, 0.89, -0.11), hipR: v(-0.1, 0.89, 0.11), kneeL: v(0.08, 0.5, -0.16), kneeR: v(0.08, 0.5, 0.16),
  footL: v(0, 0.05, -0.17), footR: v(0, 0.05, 0.17), chest: v(0.2, 1.16, 0), neck: v(0.29, 1.22, 0), head: v(0.4, 1.25, 0),
  shL: v(0.22, 1.18, -0.19), shR: v(0.22, 1.18, 0.19), elL: v(0.2, 0.86, -0.23), elR: v(0.2, 0.86, 0.23), handL: v(0.12, 0.58, -0.17), handR: v(0.12, 0.58, 0.17),
};
function runPose(ph) {      // a jog on the spot: legs swing from the hip, the arms against them
  const p = {}, lean = 0.07, bob = 0.035 * Math.abs(Math.sin(ph));
  p.pelvis = v(0, 0.95 + bob, 0); p.chest = v(lean, 1.38 + bob, 0); p.neck = v(lean + 0.02, 1.5 + bob, 0); p.head = v(lean + 0.05, 1.64 + bob, 0);
  for (const [sd, z, o] of [["L", -1, 0], ["R", 1, Math.PI]]) {
    const f = ph + o, th = 0.55 * Math.sin(f), bend = 0.25 + 0.95 * (0.5 - 0.5 * Math.cos(f - 0.9));
    const hip = v(0, 0.93 + bob, z * 0.1), knee = hip.clone().add(v(0.44 * Math.sin(th), -0.44 * Math.cos(th), 0.02 * z));
    const foot = knee.clone().add(v(0.44 * Math.sin(th - bend), -0.44 * Math.cos(th - bend), 0));
    foot.y = Math.max(0.05, foot.y);
    const sh = v(lean, 1.42 + bob, z * 0.19), a = -0.5 * Math.sin(f);
    const el = sh.clone().add(v(0.27 * Math.sin(a), -0.27 * Math.cos(a), 0.03 * z));
    const hand = el.clone().add(v(0.24 * Math.cos(a * 0.6), 0.24 * Math.sin(a * 0.6) + 0.06, -0.03 * z));
    Object.assign(p, { ["hip" + sd]: hip, ["knee" + sd]: knee, ["foot" + sd]: foot, ["sh" + sd]: sh, ["el" + sd]: el, ["hand" + sd]: hand });
  }
  return p;
}
const PART = { // which stage of the punch moves each joint
  footR: "legs", kneeR: "legs", footL: "legs", kneeL: "legs", pelvis: "hips", hipL: "hips", hipR: "hips",
  chest: "torso", neck: "torso", head: "torso", shL: "torso", shR: "torso", elL: "torso", handL: "torso", elR: "arm", handR: "arm",
};
const BONES = [
  ["footL", "kneeL", 0.056, "legL"], ["kneeL", "hipL", 0.072, "legL"], ["footR", "kneeR", 0.056, "legR"], ["kneeR", "hipR", 0.072, "legR"],
  ["hipL", "hipR", 0.088, "hips"], ["pelvis", "chest", 0.128, "torso"], ["shL", "shR", 0.074, "torso"], ["chest", "neck", 0.052, "torso"],
  ["shL", "elL", 0.052, "armL"], ["elL", "handL", 0.046, "armL"], ["shR", "elR", 0.052, "armR"], ["elR", "handR", 0.046, "armR"],
];
const JOINTS = { kneeL: [0.064, "legL"], kneeR: [0.064, "legR"], hipL: [0.088, "hips"], hipR: [0.088, "hips"], pelvis: [0.112, "hips"],
  chest: [0.138, "torso"], shL: [0.078, "torso"], shR: [0.078, "torso"], elL: [0.056, "armL"], elR: [0.056, "armR"], head: [0.12, "head"] };

class Figure {
  constructor(scene, { gloves = true } = {}) {
    this.mats = {};
    for (const g of ["legL", "legR", "hips", "torso", "armL", "armR", "head", "gloveL", "gloveR", "footL", "footR"])
      this.mats[g] = new THREE.MeshStandardMaterial({ color: INK.clone(), roughness: 0.42, metalness: 0.1 });
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 20), sph = new THREE.SphereGeometry(1, 24, 16);
    this.bones = BONES.map(([a, b, r, g]) => { const m = new THREE.Mesh(cyl, this.mats[g]); scene.add(m); return { a, b, r, m }; });
    this.joints = Object.entries(JOINTS).map(([j, [r, g]]) => { const m = new THREE.Mesh(sph, this.mats[g]); m.scale.setScalar(r); scene.add(m); return { j, m }; });
    for (const s of ["L", "R"]) {
      const hand = new THREE.Mesh(sph, this.mats["glove" + s]); hand.scale.setScalar(gloves ? 0.092 : 0.058); scene.add(hand);
      const foot = new THREE.Mesh(sph, this.mats["foot" + s]); foot.scale.set(0.12, 0.052, 0.062); scene.add(foot);
      this.joints.push({ j: "hand" + s, m: hand }, { j: "foot" + s, m: foot, foot: true });
    }
    this.toe = 0.05;
    if (gloves) { this.glow("gloveL", 1); this.glow("gloveR", 1); }
  }
  glow(group, k) {
    const m = this.mats[group];
    m.color.lerpColors(INK, RED, clamp01(k));
    m.emissive.copy(RED).multiplyScalar(0.5 * clamp01(k));
  }
  set(pose) {
    for (const { a, b, r, m } of this.bones) {
      const d = pose[b].clone().sub(pose[a]), len = d.length();
      m.position.copy(pose[a]).addScaledVector(d, 0.5);
      m.scale.set(r, len, r);
      m.quaternion.setFromUnitVectors(Y, d.normalize());
    }
    for (const { j, m, foot } of this.joints) { m.position.copy(pose[j]); if (foot) m.position.x += this.toe; }
  }
}
const mix = (A, B, k) => { const o = {}; for (const j in A) o[j] = A[j].clone().lerp(B[j] || A[j], typeof k === "function" ? k(j) : k); return o; };

function base(W, H) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555566, 2.4));
  const key = new THREE.DirectionalLight(0xffffff, 3.2); key.position.set(2.5, 4, 3.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 2.2); rim.position.set(-3, 2.5, -3); scene.add(rim);
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 60);
  return { scene, camera };
}
// Put world point `target` on the canvas so that the floor under it lands at opts.at = [x, floorY] at opts.at[2] px per metre.
function aim(camera, W, H, target, az, lift, opts) {
  const [cx, floorY, px] = opts.at || [W / 2, H * 0.8, 190];
  const dist = H / (2 * px * TAN);
  if (opts.mirror) az = Math.PI - az;
  camera.position.set(target.x + Math.sin(az) * dist, target.y + lift, target.z + Math.cos(az) * dist);
  camera.lookAt(target);
  camera.setViewOffset(W, H, -(cx - W / 2), -(floorY - target.y * px - H / 2), W, H);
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
function barbell(parent, steel, dark, len = 1.9) {
  const g = new THREE.Group(), h = len / 2;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 16), steel); rod.rotation.x = Math.PI / 2; g.add(rod);
  for (const s of [-1, 1]) for (const [z, r, w, red] of [[h - 0.33, 0.225, 0.05, true], [h - 0.26, 0.225, 0.05, false], [h - 0.2, 0.16, 0.04, false]]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 36), red ? new THREE.MeshStandardMaterial({ color: 0xe8112d, roughness: 0.5 }) : dark);
    plate.rotation.x = Math.PI / 2; plate.position.z = s * z; g.add(plate);
  }
  parent.add(g); return g;
}
const metal = () => [new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.3, metalness: 0.7 }), new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.55 })];

const SCENES = {
  // one slow punch, lit up in the order the words name it: marks.a (first label), marks.b (second label)
  chain(W, H, opts) {
    const { scene, camera } = base(W, H), fig = new Figure(scene);
    const r1 = ring(scene), r2 = ring(scene);
    return { scene, camera, draw: (s, marks) => {
      const a = marks.a ?? 0.8, b = marks.b ?? a + 1.2, hit = b + 0.42;
      const stage = { legs: ease((s - a) / 0.5) * 0.45 + ease((s - b + 0.05) / 0.3) * 0.55, hips: ease((s - b + 0.05) / 0.32), torso: ease((s - b - 0.08) / 0.3), arm: out((s - b - 0.2) / 0.22) };
      const pose = mix(STANCE, CROSS, (j) => stage[PART[j]]);
      const bob = Math.sin(s * 5.2) * 0.012 * (1 - stage.hips);
      for (const j in pose) if (!j.startsWith("foot")) pose[j].y += bob;
      fig.set(pose);
      fig.glow("legR", ease((s - a) / 0.25)); fig.glow("footR", ease((s - a) / 0.25));
      fig.glow("hips", ease((s - b) / 0.22)); fig.glow("torso", ease((s - b - 0.12) / 0.22) * 0.85); fig.glow("armR", ease((s - b - 0.22) / 0.18));
      aim(camera, W, H, v(0.22, 0.9, 0), 0.3 + 0.05 * s, 0.45, opts);
      impact(r1, camera, pose.handR, (s - hit) / 0.55, 0.34); impact(r2, camera, pose.handR, (s - hit - 0.12) / 0.6, 0.54);
      return (opts.labels || []).map(([text, , joint], i) => ({ text, at: pose[joint], side: opts.side || "l", on: s >= (i ? b : a) }));
    } };
  },
  // arm punches with a body that never moves
  arms(W, H, opts) {
    const { scene, camera } = base(W, H), fig = new Figure(scene);
    const r1 = ring(scene);
    let bag = null;
    if (opts.bag) {
      const [steel, dark] = metal();
      bag = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 1.0, 28), dark); body.position.y = -0.95; bag.add(body);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.45, 8), steel); rope.position.y = -0.225; bag.add(rope);
      bag.position.set(0.93, 2.25, 0.02); scene.add(bag);
    }
    fig.glow("armL", 1); fig.glow("armR", 1);
    const P = 0.84;
    return { scene, camera, draw: (s, marks) => {
      const ph = (s % P) / P;
      const kr = Math.pow(Math.sin(Math.PI * clamp01(ph / 0.5)), 2), kl = Math.pow(Math.sin(Math.PI * clamp01((ph - 0.5) / 0.5)), 2);
      const pose = mix(mix(STANCE, { ...STANCE, ...JAB_R }, kr), { ...STANCE, ...JAB_L }, (j) => (j === "elL" || j === "handL" ? kl : 0));
      fig.set(pose);
      const hand = ph < 0.5 ? pose.handR : pose.handL, since = ((ph < 0.5 ? ph : ph - 0.5) - 0.25) * P;
      impact(r1, camera, hand, since / 0.3, 0.2);
      if (bag) bag.rotation.z = -0.018 * Math.exp(-((s % (P / 2)) * 6));
      aim(camera, W, H, v(opts.bag ? 0.38 : 0.2, 0.9, 0), (opts.bag ? 0.75 : 0.3) + 0.05 * s, 0.45, opts);
      return opts.label ? [{ text: opts.label, at: pose.chest, side: opts.stamp || "u", on: s >= (marks.a ?? 0.6), big: true }] : [];
    } };
  },
  // curls: arms, and only arms
  curl(W, H, opts) {
    const { scene, camera } = base(W, H), fig = new Figure(scene, { gloves: false });
    const [steel, dark] = metal(), bells = [barbell(scene, steel, dark, 0.52), barbell(scene, steel, dark, 0.52)];
    bells.forEach((b) => b.scale.set(0.42, 0.42, 1));
    fig.glow("armL", 1); fig.glow("armR", 1); fig.toe = 0.06;
    const P = 1.5;
    return { scene, camera, draw: (s, marks) => {
      const ph = (s % P) / P, up = (x) => Math.pow(Math.sin(Math.PI * clamp01(x)), 2);
      const k = { R: up(ph / 0.55), L: up((ph - 0.45) / 0.55) + up((ph + 0.55) / 0.55) };
      const pose = mix(STAND, STAND, 0);
      for (const [sd, z] of [["L", -1], ["R", 1]]) pose["hand" + sd] = v(0.1 + 0.16 * Math.sin(k[sd] * 1.9), 0.88 + 0.5 * k[sd], z * (0.24 - 0.03 * k[sd]));
      fig.set(pose);
      bells[0].position.copy(pose.handL); bells[1].position.copy(pose.handR);
      aim(camera, W, H, v(0.05, 0.9, 0), 1.0 + 0.04 * s, 0.4, opts);
      return opts.label ? [{ text: opts.label, at: pose.chest, side: opts.stamp || "u", on: s >= (marks.a ?? 0.6), big: true }] : [];
    } };
  },
  // jogging on the spot: one pace
  run(W, H, opts) {
    const { scene, camera } = base(W, H), fig = new Figure(scene, { gloves: false });
    return { scene, camera, draw: (s, marks) => {
      const pose = runPose(s * 8.5);
      fig.set(pose);
      aim(camera, W, H, v(0.05, 0.9, 0), (opts.cam === "front" ? 1.15 : 0.35) + 0.04 * s, 0.4, opts);
      return opts.label ? [{ text: opts.label, at: pose.chest, side: opts.stamp || "u", on: s >= (marks.a ?? 0.6), big: true }] : [];
    } };
  },
  // bent over, hands on the knees, heaving
  gassed(W, H, opts) {
    const { scene, camera } = base(W, H), fig = new Figure(scene);
    fig.toe = 0.06;
    return { scene, camera, draw: (s, marks) => {
      const br = Math.sin(s * 7.5), pose = mix(GASSED, GASSED, 0);
      for (const j of ["chest", "neck", "head", "shL", "shR"]) { pose[j].y += 0.035 * br; pose[j].x -= 0.012 * br; }
      for (const j of ["elL", "elR"]) pose[j].y += 0.015 * br;
      fig.set(pose);
      fig.glow("torso", 0.35 + 0.3 * (0.5 + 0.5 * br));
      aim(camera, W, H, v(0.12, 0.72, 0), 0.5 + 0.04 * s, 0.45, opts);
      return opts.label ? [{ text: opts.label, at: pose.chest, side: opts.stamp || "u", on: s >= (marks.a ?? 0.6), big: true }] : [];
    } };
  },
  // steady jog (marks.a: the first label), then a round: fast flurries (marks.b)
  bursts(W, H, opts) {
    const { scene, camera } = base(W, H), fig = new Figure(scene);
    const r1 = ring(scene), P = 0.3;
    return { scene, camera, draw: (s, marks) => {
      const a = marks.a ?? 0.8, b = marks.b ?? a + 1.4, k = ease((s - b + 0.12) / 0.2);
      const ph = (Math.max(0, s - b) % P) / P, on = Math.sin(((s - b) * Math.PI) / 0.9) > -0.35 ? 1 : 0;   // flurry, breath, flurry
      const kr = Math.pow(Math.sin(Math.PI * clamp01(ph / 0.5)), 2) * on, kl = Math.pow(Math.sin(Math.PI * clamp01((ph - 0.5) / 0.5)), 2) * on;
      const fight = mix(mix(STANCE, { ...STANCE, ...JAB_R }, kr), { ...STANCE, ...JAB_L }, (j) => (j === "elL" || j === "handL" ? kl : 0));
      const pose = mix(runPose(s * 8.5), fight, k);
      fig.set(pose);
      fig.glow("torso", ease((s - a) / 0.25) * (1 - k) * 0.8); fig.glow("armL", k); fig.glow("armR", k);
      const hand = ph < 0.5 ? pose.handR : pose.handL;
      aim(camera, W, H, v(0.2, 0.9, 0), 0.3 + 0.05 * s, 0.45, opts);
      impact(r1, camera, hand, k * on * (((ph < 0.5 ? ph : ph - 0.5) - 0.2) * P) / 0.12, 0.2);
      const [la, lb] = opts.labels || [];
      const side = opts.stamp || opts.side || "l", big = !!opts.stamp;     // under the written hook when there is room for a stamp
      return [la && { text: la[0], at: pose.chest, side, big, on: s >= a && s < b }, lb && { text: lb[0], at: pose.chest, side, big, on: s >= b }].filter(Boolean);
    } };
  },
  // footwork after a punch. mode: leave (throw, step off), pose (throw and stand there), shuffle (in and out),
  // admire (timed: throws, stands there at marks.a, gets hit at marks.b)
  feet(W, H, opts) {
    const { scene, camera } = base(W, H), fig = new Figure(scene);
    const r1 = ring(scene), mode = opts.mode || "leave";
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), new THREE.MeshStandardMaterial({ color: 0xe8112d, roughness: 0.45 }));
    glove.visible = false; scene.add(glove);
    return { scene, camera, draw: (s, marks) => {
      let k = 0, dx = 0, dz = 0, bob = 0, hitK = -1, labels = [];
      if (mode === "leave") {
        const ph = (s % 1.7) / 1.7;
        k = out(ph / 0.16) * (1 - ease((ph - 0.22) / 0.14));
        const away = ease((ph - 0.3) / 0.25) * (1 - ease((ph - 0.82) / 0.18));
        dx = -0.42 * away; dz = 0.3 * away; bob = 0.03 * Math.abs(Math.sin(ph * Math.PI * 6)) * away;
      } else if (mode === "pose") {
        const ph = (s % 2.2) / 2.2;
        k = out(ph / 0.1) * (1 - ease((ph - 0.9) / 0.1));
      } else if (mode === "shuffle") {
        const ph = (s % 0.9) / 0.9;
        dx = 0.2 * Math.sin(ph * 2 * Math.PI); bob = 0.035 * Math.abs(Math.sin(ph * 2 * Math.PI));
        k = 0.55 * Math.pow(Math.max(0, Math.sin(ph * 2 * Math.PI)), 4);
      } else {
        const a = marks.a ?? 1.0, b = marks.b ?? a + 1.4;
        k = out((s - a + 0.85) / 0.16);
        hitK = (s - b) / 0.5;
        const g = clamp01((s - b + 0.3) / 0.3);
        glove.visible = s > b - 0.3 && s < b + 0.6;
        dx = -0.1 * out(hitK) * (hitK > 0 ? 1 : 0);
        const lab = opts.labels || [];
        labels = lab.map(([text, , joint], i) => ({ text, joint, timed: true, on: i ? s >= b : s >= a && (!opts.stamp || s < b) }));
        fig.glow("head", hitK > 0 ? 1 - clamp01(hitK - 0.6) : 0);
        glove.userData.g = g;
      }
      const pose = mix(STANCE, CROSS, (j) => k * (PART[j] === "legs" ? 0.8 : 1));
      for (const j in pose) { pose[j].x += dx; pose[j].z += dz; if (!j.startsWith("foot")) pose[j].y += bob; }
      if (hitK > 0) { const rk = out(hitK); for (const j of ["head", "neck"]) { pose[j].x -= 0.1 * rk; pose[j].y -= 0.02 * rk; } }
      fig.set(pose);
      if (glove.visible) glove.position.set(pose.head.x + 0.2 + 1.5 * (1 - glove.userData.g) + (hitK > 0 ? 0.25 * out(hitK) : 0), pose.head.y + 0.02, 0.05);
      aim(camera, W, H, v(0.2, 0.9, 0), 0.3 + 0.05 * s, 0.45, opts);
      impact(r1, camera, mode === "admire" ? pose.head : pose.handR, mode === "admire" ? hitK : -1, 0.4);
      if (opts.label) labels.push({ text: opts.label, joint: "chest", on: s >= (marks.a ?? 0.6), stamp: true });
      return labels.map((l) => { const st = l.stamp || (l.timed && opts.stamp); return { text: l.text, at: pose[l.joint], side: st ? opts.stamp || "u" : opts.side || "l", on: l.on, big: !!st }; });
    } };
  },
  // the guard. mode: up (held high), drop (sinks, snaps back), bottles (held with two water bottles),
  // timed (up until marks.b, then it drops and a shot comes in; marks.a is the first label)
  guard(W, H, opts) {
    const mode = opts.mode || "up", { scene, camera } = base(W, H), fig = new Figure(scene, { gloves: mode !== "bottles" });
    const r1 = ring(scene);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), new THREE.MeshStandardMaterial({ color: 0xe8112d, roughness: 0.45 }));
    glove.visible = false; scene.add(glove);
    const bottles = mode === "bottles" ? [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0x8fc4ff, roughness: 0.25, metalness: 0.1 })); scene.add(m); return m; }) : [];
    return { scene, camera, draw: (s, marks) => {
      let k = 0, hitK = -1, labels = [];
      if (mode === "drop") { const ph = (s % 2.6) / 2.6; k = ease(ph / 0.72) * (1 - out((ph - 0.78) / 0.1)); }
      else if (mode === "timed") {
        const a = marks.a ?? 1.0, b = marks.b ?? a + 1.2;
        k = ease((s - b + 0.15) / 0.35); hitK = (s - b - 0.45) / 0.5;
        glove.visible = s > b + 0.15 && s < b + 1.1; glove.userData.g = clamp01((s - b - 0.15) / 0.3);
        labels = (opts.labels || []).map(([text, , joint], i) => ({ text, joint, timed: true, on: i ? s >= b : s >= a && (!opts.stamp || s < b) }));
        fig.glow("head", hitK > 0 ? 1 - clamp01(hitK - 0.6) : 0);
      }
      const tired = mode === "bottles" ? 0.5 + 0.5 * Math.sin(s * 3) : k;
      const pose = mix(GUARD, DROP, k), bob = 0.012 * Math.sin(s * 5.2), shake = mode === "bottles" ? 0.006 * Math.sin(s * 31) : 0;
      for (const j in pose) if (!j.startsWith("foot")) pose[j].y += bob;
      for (const j of ["handL", "handR", "elL", "elR"]) pose[j].y += shake;
      if (hitK > 0) { const rk = out(hitK); for (const j of ["head", "neck"]) { pose[j].x -= 0.1 * rk; pose[j].y -= 0.02 * rk; } }
      fig.set(pose);
      fig.glow("armL", tired); fig.glow("armR", tired);
      bottles.forEach((m, i) => m.position.copy(i ? pose.handR : pose.handL).add(v(0, 0.06, 0)));
      if (glove.visible) glove.position.set(pose.head.x + 0.2 + 1.5 * (1 - glove.userData.g) + (hitK > 0 ? 0.25 * out(hitK) : 0), pose.head.y + 0.02, 0.05);
      aim(camera, W, H, v(0.12, 0.9, 0), 0.55 + 0.05 * s, 0.45, opts);
      impact(r1, camera, pose.head, hitK, 0.4);
      if (opts.label) labels.push({ text: opts.label, joint: "chest", on: s >= (marks.a ?? 0.6), stamp: true });
      return labels.map((l) => { const st = l.stamp || (l.timed && opts.stamp); return { text: l.text, at: pose[l.joint], side: st ? opts.stamp || "u" : opts.side || "l", on: l.on, big: !!st }; });
    } };
  },
  // a figure on a bench, pressing
  bench(W, H, opts) {
    const { scene, camera } = base(W, H), fig = new Figure(scene, { gloves: false });
    const [steel, dark] = metal();
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.09, 0.3), new THREE.MeshStandardMaterial({ color: 0x8b8e96, roughness: 0.6 })); pad.position.set(0.08, 0.415, 0); scene.add(pad);
    for (const x of [0.6, -0.42]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.37, 0.34), steel); leg.position.set(x, 0.185, 0); scene.add(leg); }
    const bar = barbell(scene, steel, dark);
    fig.toe = -0.05;
    return { scene, camera, draw: (s, marks) => {
      const yb = 0.74 + 0.36 * (0.5 - 0.5 * Math.cos((2 * Math.PI * s) / 1.5)), k = (yb - 0.74) / 0.36;
      const pose = {   // lying along x, head at +x so the bar sits on the right of the picture
        pelvis: v(-0.25, 0.56, 0), hipL: v(-0.25, 0.55, 0.11), hipR: v(-0.25, 0.55, -0.11), chest: v(0.25, 0.6, 0), neck: v(0.38, 0.59, 0), head: v(0.52, 0.59, 0),
        shL: v(0.27, 0.59, 0.2), shR: v(0.27, 0.59, -0.2), kneeL: v(-0.64, 0.56, 0.15), kneeR: v(-0.64, 0.56, -0.15), footL: v(-0.7, 0.05, 0.17), footR: v(-0.7, 0.05, -0.17),
        elL: v(0.26, 0.43 + 0.43 * k, 0.4 - 0.12 * k), elR: v(0.26, 0.43 + 0.43 * k, -0.4 + 0.12 * k), handL: v(0.27, yb, 0.33), handR: v(0.27, yb, -0.33),
      };
      fig.set(pose); bar.position.set(0.27, yb, 0);
      aim(camera, W, H, v(0, 0.62, 0), (opts.cam === "head" ? 0.75 : -0.62) - 0.05 * s, opts.cam === "head" ? 0.95 : 0.75, opts);
      return opts.label ? [{ text: opts.label, at: v(0.27, 1.34, 0), side: opts.stamp || "u", on: s >= (marks.a ?? 1), big: true }] : [];
    } };
  },
  // the bar on its own, turning
  barbell(W, H, opts) {
    const { scene, camera } = base(W, H);
    const [steel, dark] = metal(), spin = new THREE.Group(); scene.add(spin);
    const bar = barbell(spin, steel, dark);
    return { scene, camera, draw: (s, marks) => {
      spin.rotation.y = 0.9 + 0.5 * Math.sin(s * 0.9); bar.position.set(0, 0.62 + 0.03 * Math.sin(s * 2.1), 0); bar.rotation.x = s * 1.6;
      aim(camera, W, H, v(0, 0.62, 0), 0.2, 0.5, opts);
      return opts.label ? [{ text: opts.label, at: v(0, 1.02, 0), side: opts.stamp || "u", on: s >= (marks.a ?? 1), big: true }] : [];
    } };
  },
};

export function createStage(canvas, W, H) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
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
