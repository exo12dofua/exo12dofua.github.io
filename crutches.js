// Realistic clinical Lofstrand forearm crutches (muletas canadienses) attached live to the
// Mixamo wearer rig's LeftHand/LeftForeArm and RightHand/RightForeArm bones in Three.js.
//
// Geometry & Kinematics:
//   - Grip sits inside the character's palm (world position of Hand -> HandMiddle1 midpoint).
//   - Upper tube + open C-shaped forearm cuff aligns cleanly along the ForeArm -> Hand axis.
//   - Lower shaft extends from the palm grip straight down to a rubber ferrule tip, smoothly
//     clamped to y >= 0.0 (floor / treadmill surface) with a slight lateral splay so it never
//     clips the exoskeleton links across Walk, HipYawTurn, Stairs, and SitToStand.
import * as THREE from 'three';

function buildOneCrutch(sideSign) {
  // Local coordinates of the root group: origin = palm grip center
  const root = new THREE.Group();
  root.name = sideSign > 0 ? 'Crutch_R' : 'Crutch_L';

  const matAlu = new THREE.MeshStandardMaterial({ color: 0xb8c2cc, metalness: 0.78, roughness: 0.28 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x1e242b, metalness: 0.15, roughness: 0.62 });
  const matRubber = new THREE.MeshStandardMaterial({ color: 0x111519, metalness: 0.05, roughness: 0.88 });
  const matAccent = new THREE.MeshStandardMaterial({ color: 0x00378b, metalness: 0.35, roughness: 0.40 });

  // 1. Lower telescoping shaft group (oriented dynamically from palm grip -> ground tip)
  const lower = new THREE.Group();
  root.add(lower);

  // Shaft unit cylinder along -Y (length scaled dynamically in update() so ferrule kisses y=0 cleanly!)
  const upperTube = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 1.0, 14), matAlu);
  upperTube.position.y = -0.5;
  upperTube.castShadow = true;
  lower.add(upperTube);

  // Adjustment collar ring at mid-shaft
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.036, 16), matAccent);
  collar.position.y = -0.55;
  lower.add(collar);

  // Rubber anti-slip ferrule foot at tip (y = -L)
  const tip = new THREE.Group();
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.023, 0.048, 16), matRubber);
  ferrule.position.y = 0.024;
  ferrule.castShadow = true;
  tip.add(ferrule);
  lower.add(tip);

  // 2. Palm grip + upright forearm cuff group (oriented along ForeArm -> Hand)
  const upper = new THREE.Group();
  root.add(upper);

  // Horizontal ergonomic handle centered right inside the palm (along +Z forward)
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.115, 14), matDark);
  grip.rotation.x = Math.PI / 2;
  grip.position.set(0, 0, 0.018);
  grip.castShadow = true;
  upper.add(grip);

  // Rear knuckle bracket connecting grip to forearm upright
  const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.036, 0.048), matDark);
  knuckle.position.set(0, 0.008, -0.045);
  upper.add(knuckle);

  // Forearm upright tube going +Y (along back of forearm toward elbow, staying below elbow)
  const upright = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.195, 14), matAlu);
  upright.position.set(0, 0.105, -0.056);
  upright.castShadow = true;
  upper.add(upright);

  // Open C-shaped ergonomic forearm cuff wrapping concentrically around the forearm (at y = +0.185 m above wrist)
  const cuff = new THREE.Mesh(
    new THREE.TorusGeometry(0.058, 0.011, 10, 24, Math.PI * 1.45),
    matDark,
  );
  cuff.rotation.x = Math.PI / 2;
  // Open gap facing +Z (front of forearm), solid back centered at -Z on the upright tube
  cuff.rotation.z = Math.PI * 0.775;
  cuff.position.set(0, 0.185, 0.0);
  cuff.castShadow = true;
  upper.add(cuff);

  // Subtle navy accent band on cuff rear
  const cuffBand = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.024, 14), matAccent);
  cuffBand.position.set(0, 0.185, -0.056);
  upper.add(cuffBand);

  return { root, lower, upper, upperTube, collar, tip };
}

export function createCrutches(scene, exoModel) {
  const group = new THREE.Group();
  group.name = 'Wearer_ForearmCrutches';
  scene.add(group);

  const bones = {
    L: { hand: null, mid: null, forearm: null, arm: null },
    R: { hand: null, mid: null, forearm: null, arm: null },
  };
  let hipsBone = null;

  exoModel.traverse((o) => {
    const n = (o.name || '').toLowerCase();
    if (n.endsWith('lefthand')) bones.L.hand = o;
    else if (n.endsWith('lefthandmiddle1')) bones.L.mid = o;
    else if (n.endsWith('leftforearm')) bones.L.forearm = o;
    else if (n.endsWith('leftarm')) bones.L.arm = o;
    else if (n.endsWith('righthand')) bones.R.hand = o;
    else if (n.endsWith('righthandmiddle1')) bones.R.mid = o;
    else if (n.endsWith('rightforearm')) bones.R.forearm = o;
    else if (n.endsWith('rightarm')) bones.R.arm = o;
    else if (n.endsWith('hips')) hipsBone = o;
  });

  const left = buildOneCrutch(-1);
  const right = buildOneCrutch(+1);
  group.add(left.root, right.root);

  const pHand = new THREE.Vector3();
  const pMid = new THREE.Vector3();
  const pFore = new THREE.Vector3();
  const pHips = new THREE.Vector3();
  const pGrip = new THREE.Vector3();
  const pTip = new THREE.Vector3();
  const vArm = new THREE.Vector3();
  const vDown = new THREE.Vector3();
  const vFwd = new THREE.Vector3();
  const vSide = new THREE.Vector3();
  const vOut = new THREE.Vector3();
  const mRot = new THREE.Matrix4();
  const upY = new THREE.Vector3(0, 1, 0);
  const negY = new THREE.Vector3(0, -1, 0);

  function updateOne(cr, b, sideSign, motionName, phase) {
    if (!b.hand || !b.forearm) {
      cr.root.visible = false;
      return;
    }
    cr.root.visible = true;
    b.hand.getWorldPosition(pHand);
    b.forearm.getWorldPosition(pFore);
    if (b.mid) {
      b.mid.getWorldPosition(pMid);
      pGrip.lerpVectors(pHand, pMid, 0.45);
    } else {
      pGrip.copy(pHand);
    }

    // Compute outward radial direction from hips so lower shaft splays cleanly outside the exo
    if (hipsBone) {
      hipsBone.getWorldPosition(pHips);
      vOut.subVectors(pGrip, pHips);
      vOut.y = 0;
      if (vOut.lengthSq() > 1e-4) vOut.normalize();
      else vOut.set(0, 0, sideSign);
    } else {
      vOut.set(0, 0, sideSign);
    }
    // Keep root concentric with wrist/palm so the forearm cuff wraps cleanly around the forearm
    cr.root.position.copy(pGrip);

    // Orient upper forearm cuff along Hand -> ForeArm vector
    vArm.subVectors(pFore, pHand).normalize();
    // Construct orthonormal basis for upper group: Y = along forearm toward elbow, Z = forward
    vFwd.crossVectors(vArm, vOut).multiplyScalar(sideSign);
    if (vFwd.lengthSq() < 1e-4) vFwd.set(1, 0, 0);
    else vFwd.normalize();
    const vX = new THREE.Vector3().crossVectors(vArm, vFwd).normalize();
    vFwd.crossVectors(vX, vArm).normalize();
    mRot.makeBasis(vX, vArm, vFwd);
    cr.upper.quaternion.setFromRotationMatrix(mRot);

    // Compute natural ground ferrule tip position: slightly outboard (+0.085 m) and slightly forward
    // so the crutches form a stable, realistic clinical tripod!
    const splayLat = 0.085;
    const splayFwd = motionName === 'SitToStand' ? 0.095 : 0.055;
    pTip.copy(pGrip);
    pTip.addScaledVector(vOut, splayLat);
    // Forward direction (+X when facing +X): Up x Right = (+oz, 0, -ox) for Right (sideSign=+1)
    const fwdX = sideSign * vOut.z;
    const fwdZ = -sideSign * vOut.x;
    pTip.x += fwdX * splayFwd;
    pTip.z += fwdZ * splayFwd;

    // During Walk swing phase for this arm, lift tip slightly (~35 mm) off the treadmill, else plant at y=0.0!
    let tipY = 0.0;
    if (motionName === 'Walk') {
      const armPhase = (phase + (sideSign > 0 ? 0.0 : 0.5)) % 1.0;
      const lift = Math.max(0, Math.sin(armPhase * Math.PI * 2));
      tipY = 0.032 * Math.pow(lift, 1.8);
    } else if (motionName === 'Stairs') {
      const armPhase = (phase + (sideSign > 0 ? 0.0 : 0.5)) % 1.0;
      tipY = 0.045 * Math.max(0, Math.sin(armPhase * Math.PI * 2));
    }
    // Keep realistic fixed crutch shaft length (~0.84 m..1.05 m) clamped cleanly to floor y >= tipY
    pTip.y = Math.max(tipY, pGrip.y - 1.06);
    if (pTip.y > tipY && pGrip.y > 0.40) pTip.y = tipY;

    vDown.subVectors(pTip, pGrip);
    const L = Math.max(0.35, vDown.length());
    cr.lower.quaternion.setFromUnitVectors(negY, vDown.clone().normalize());
    cr.upperTube.scale.y = Math.max(0.25, L - 0.045);
    cr.upperTube.position.y = -(L - 0.045) / 2;
    cr.collar.position.y = -L * 0.52;
    cr.tip.position.y = -L;
  }

  return {
    group,
    setVisible(v) { group.visible = !!v; },
    update(motionName, phase) {
      if (!group.visible) return;
      exoModel.updateMatrixWorld(true);
      updateOne(left, bones.L, -1, motionName, phase);
      updateOne(right, bones.R, +1, motionName, phase);
    },
  };
}
