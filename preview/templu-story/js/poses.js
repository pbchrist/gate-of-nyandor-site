// Upright cats. The rig only ships four-legged clips, so standing, casting, reading and hind-leg
// walking are solved here from bone directions, on top of the breathing Idle clip.
import * as THREE from '../vendor/three.module.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const a = V(), b = V(), d = V(), q = new THREE.Quaternion(), qr = new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);

function aim(cat, bone, child, dir) { // turn `bone` so that bone->child points along dir (cat space)
  if (!bone || !child) return;
  bone.getWorldPosition(a); child.getWorldPosition(b); b.sub(a); cat.root.getWorldQuaternion(qr).invert(); b.applyQuaternion(qr).normalize();
  q.setFromUnitVectors(b, d.copy(dir).normalize()); cat.worldTurn(bone, q);
}
const dir = (deg, x = 0) => { const r = deg * Math.PI / 180; return V(x, -Math.cos(r), Math.sin(r)); }; // 0 = straight down, + = forward

const AFFECT = ['hips', 'spine_01', 'spine_02', 'spine_03', 'chest', 'neck_01', 'neck_02', 'head', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'upperarmL', 'upperarmR', 'forearmL', 'forearmR', 'handL', 'handR', 'h_digit3_01L', 'h_digit3_01R', 'scapulaL', 'scapulaR', 'tail_01', 'tail_02', 'tail_03', 'tail_04'];

/** mode: 'stand' | 'cast' | 'read' | 'carry'. walk: metres per second on hind legs. */
export function upright(mode = 'stand') {
  let w = 0, ph = Math.random() * 6; const q0 = {}; let hip0 = V();
  const fn = (cat, dt) => {
    const B = cat.bones, t = cat.t; w = Math.min(1, w + dt * 2.5); const W = w * w * (3 - 2 * w);
    for (const k of AFFECT) if (B[k]) (q0[k] ||= new THREE.Quaternion()).copy(B[k].quaternion); hip0.copy(B.hips.position);
    cat.root.updateMatrixWorld(true);
    const walk = fn.speed || 0; ph += dt * (walk * 7.5); const mv = Math.min(1, walk * 1.6), s = Math.sin(ph);
    const br = Math.sin(t * 1.5) * 1.1, sway = Math.sin(t * .6) * 1.6;
    // trunk up
    q.setFromAxisAngle(X, (-66 + (mode === 'read' ? 8 : 0) + br * .4) * Math.PI / 180); cat.worldTurn(B.hips, q);
    q.setFromAxisAngle(Z, (sway * .5 + s * 3 * mv) * Math.PI / 180); cat.worldTurn(B.hips, q);
    for (const k of ['spine_01', 'spine_02', 'spine_03']) { q.setFromAxisAngle(X, (-5.5 + br * .3) * Math.PI / 180); cat.worldTurn(B[k], q); }
    q.setFromAxisAngle(X, 14 * Math.PI / 180); cat.worldTurn(B.neck_01, q); q.setFromAxisAngle(X, 24 * Math.PI / 180); cat.worldTurn(B.neck_02, q);
    q.setFromAxisAngle(X, (mode === 'read' ? 62 : 38) * Math.PI / 180); cat.worldTurn(B.head, q);
    // hind legs
    for (const [S, sg, p] of [['L', 1, s], ['R', -1, -s]]) {
      const lift = Math.max(0, Math.cos(ph + (sg > 0 ? 0 : Math.PI))) * mv;
      aim(cat, B['thigh' + S], B['shin' + S], dir(38 + p * 24 * mv + lift * 18, sg * .16));
      aim(cat, B['shin' + S], B['foot' + S], dir(-34 + p * 14 * mv - lift * 30, sg * .03));
      aim(cat, B['foot' + S], B['h_digit3_01' + S], dir(16 + p * 10 * mv - lift * 10, sg * .02));
      aim(cat, B['h_digit3_01' + S], B['h_digit3_02' + S], V(sg * .12, -.25, 1));
      // forelegs
      let up = 14, fo = 62, ox = .12, hx = 24;
      if (mode === 'cast') { const c = Math.sin(t * 2.1 + (sg > 0 ? 0 : 1.2)), c2 = Math.cos(t * 2.1); up = 52 + c * 13; fo = 112 + c2 * 18; ox = .28 + c * .12; hx = 90; }
      if (mode === 'read') { up = 30; fo = 84 + Math.sin(t * .7 + sg) * 4; ox = .1; hx = 60; }
      if (mode === 'carry') { up = 24; fo = 88; ox = .06; hx = 80; }
      up += -p * 14 * mv * (mode === 'stand' ? 1 : .2);
      aim(cat, B['upperarm' + S], B['forearm' + S], dir(up, sg * ox));
      aim(cat, B['forearm' + S], B['hand' + S], dir(fo, -sg * ox * .7));
      aim(cat, B['hand' + S], B['f_digit3_01' + S], dir(hx, -sg * .05));
    }
    // tail trails low and curls
    aim(cat, B.tail_01, B.tail_02, V(sway * .03, -.55, -1)); aim(cat, B.tail_02, B.tail_03, V(sway * .06, -.6, -1)); aim(cat, B.tail_03, B.tail_04, V(sway * .1, -.35, -1)); aim(cat, B.tail_04, B.tail_05, V(sway * .14, -.05, -1));
    // stand on the floor: drop the lower toe to zero, hips over the feet
    cat.root.updateMatrixWorld(true);
    const L = B.h_digit3_02L.getWorldPosition(a).clone(), R = B.h_digit3_02R.getWorldPosition(b).clone(); cat.root.worldToLocal(L); cat.root.worldToLocal(R);
    const H = B.hips.getWorldPosition(V()); const ho = cat.root.worldToLocal(H.clone());
    const target = V(ho.x, ho.y - Math.min(L.y, R.y) + .022, ho.z - (L.z + R.z) / 2 + .02); cat.root.localToWorld(target); B.hips.parent.worldToLocal(target);
    B.hips.position.copy(hip0).lerp(target, W);
    if (W < 1) for (const k of AFFECT) if (B[k]) { q.copy(B[k].quaternion); B[k].quaternion.copy(q0[k]).slerp(q, W); }
    cat.root.updateMatrixWorld(true);
  };
  fn.speed = 0; fn.upright = true; return fn;
}
