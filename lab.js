// 3D biomechanics / gait-analysis lab for the Exo4DOF web viewer. Real geometry, so nothing warps as the camera
// moves (a projected 360 photo stretches anything that was near its camera). The walker stays at the origin on the
// flush split-belt treadmill (built in index.html) and walks along +X.
// Contents: sheet-vinyl floor with a force-plate walkway, acoustic wall panels and the lab sign, frosted windows,
// tiled ceiling with LED panels, a motion-capture truss with 12 ring-lit cameras, parallel bars, a body-weight-support
// rail over the treadmill, an operator desk whose two monitors plot the live joint angles from walk_meta.json,
// whiteboard (real rectified photo, textures/SOURCES.txt), lockers, door,
// sagittal video camera on a tripod, the "La Universidad que todos queremos" mural, rehab stairs, exam table, cart with
// EMG laptop, live feedback TV, wall clock with the real time, posters, plants, floor tape and the rest of the clutter
// a working lab has. Static parts are merged per material at the end (a few dozen draw calls). The room also renders
// its own reflection map, so the aluminium reflects this room.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RX = 8.0, RZ = 6.5, RH = 3.8;          // half length, half width, height (m)
const TAU = Math.PI * 2;

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// true if a locally installed font is really there (its glyph widths differ from the fallback's)
function fontOk(name) {
  const c = document.createElement('canvas').getContext('2d'), t = 'Hamburgefonstiv 0123';
  for (const fb of ['monospace', 'serif']) {
    c.font = `40px ${fb}`; const a = c.measureText(t).width;
    c.font = `40px "${name}", ${fb}`; if (Math.abs(c.measureText(t).width - a) > 0.5) return true;
  }
  return false;
}
function pickFont(list, fallback) { const f = list.find(fontOk); return f ? `"${f}", ${fallback}` : fallback; }
function fitFont(g, text, weight, family, size, maxW) {
  let s = size; g.font = `${weight} ${s}px ${family}`;
  while (g.measureText(text).width > maxW && s > 8) { s *= 0.97; g.font = `${weight} ${s}px ${family}`; }
  return s;
}
function wrapText(g, text, maxW) {
  const out = []; let line = '';
  for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}

// Side-view stick figure (gait poster and feedback TV). Angles in degrees: hip flexion, knee flexion, ankle dorsiflexion.
function legChain(x, y, sc, hip, knee, ank) {
  const d = Math.PI / 180, a = hip * d, s = (hip - knee) * d, f = s + ank * d;
  const k = [x + Math.sin(a) * 0.43 * sc, y + Math.cos(a) * 0.43 * sc];
  const an = [k[0] + Math.sin(s) * 0.42 * sc, k[1] + Math.cos(s) * 0.42 * sc];
  return { k, an, toe: [an[0] + Math.cos(f) * 0.17 * sc, an[1] - Math.sin(f) * 0.17 * sc], heel: [an[0] - Math.cos(f) * 0.05 * sc, an[1] + Math.sin(f) * 0.05 * sc] };
}
function drawFigure(g, x, y, sc, legs, cols, lw) {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = lw;
  legs.forEach(([h, k, a], i) => {
    const p = legChain(x, y, sc, h, k, a);
    g.strokeStyle = cols[i]; g.beginPath(); g.moveTo(x, y); g.lineTo(...p.k); g.lineTo(...p.an); g.lineTo(...p.toe); g.moveTo(...p.an); g.lineTo(...p.heel); g.stroke();
  });
  g.strokeStyle = cols[2]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.02 * sc, y - 0.5 * sc); g.stroke();
  g.beginPath(); g.arc(x + 0.03 * sc, y - 0.62 * sc, 0.1 * sc, 0, TAU); g.stroke();
  g.restore();
}

function canvasTex(w, h, draw, { srgb = true, repeat = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 8;
  return t;
}
function speckle(g, w, h, n, colors, s0 = 1, s1 = 2.5) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % colors.length];
    const s = s0 + Math.random() * (s1 - s0);
    g.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
}

export function createBiomechLab(renderer, pmrem, opts = {}) {
  const group = new THREE.Group();
  group.name = 'BiomechLab';
  const add = (mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); group.add(mesh); return mesh; };
  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const cyl = (r, h, mat, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);

  // ---- materials -------------------------------------------------------------------------------------------
  const floorTex = canvasTex(1024, 1024, (g, w, h) => {           // 2 m x 2 m of grey sheet vinyl with flecks
    g.fillStyle = '#aab0b7'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '60,70,80'},0.025)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 60 + Math.random() * 160, 0, 7); g.fill(); }
    speckle(g, w, h, 70000, ['rgba(62,70,82,0.45)', 'rgba(250,250,250,0.45)', 'rgba(120,128,138,0.5)', 'rgba(40,46,56,0.35)'], 1, 2.6);
    g.fillStyle = 'rgba(40,46,54,0.35)'; g.fillRect(0, 0, w, 2);   // sheet seam every 2 m
  }, { repeat: [RX, RZ] });
  const floorMat = new THREE.MeshPhysicalMaterial({ map: floorTex, roughness: 0.55, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.32 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe5e7ea, roughness: 0.92, metalness: 0 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.7 });
  const fabricTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#4a5f7b'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 9000, ['rgba(255,255,255,0.06)', 'rgba(0,0,0,0.12)'], 1, 1.6);
  }, { repeat: [3, 4] });
  const panelMat = new THREE.MeshStandardMaterial({ map: fabricTex, roughness: 1, metalness: 0 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xc8cdd2, metalness: 1, roughness: 0.35 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdde1e5, metalness: 1, roughness: 0.14 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a2e33, metalness: 0.6, roughness: 0.45 });
  const blackPlastic = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.45 });
  const lockerMat = new THREE.MeshStandardMaterial({ color: 0xc3c8ce, metalness: 0.35, roughness: 0.48 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: 1.7 });
  const winTex = canvasTex(256, 512, (g, w, h) => {                 // daylight through half-tilted venetian blinds
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#ffffff'); sky.addColorStop(1, '#e3ebf3');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const pitch = 20;
    for (let y = 0; y < h; y += pitch) {
      const sl = g.createLinearGradient(0, y, 0, y + 14); sl.addColorStop(0, '#c9ced4'); sl.addColorStop(0.5, '#e9ecef'); sl.addColorStop(1, '#9ea5ad');
      g.fillStyle = sl; g.fillRect(0, y, w, 14);
    }
    g.fillStyle = 'rgba(90,96,104,0.55)'; g.fillRect(w * 0.18, 0, 3, h); g.fillRect(w * 0.82, 0, 3, h);   // ladder cords
  });
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.1 });
  // soft occlusion where walls meet the floor and ceiling (ambient light only, like a baked AO pass)
  const wallAo = canvasTex(8, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#9a9a9a'); gr.addColorStop(0.08, '#ffffff'); gr.addColorStop(0.86, '#ffffff'); gr.addColorStop(0.97, '#8a8a8a'); gr.addColorStop(1, '#7a7a7a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { srgb: false });
  wallMat.aoMap = wallAo; wallMat.aoMapIntensity = 1.0;
  const edgeAo = (w, h, m) => canvasTex(512, Math.round(512 * h / w), (g, W, H) => {   // darker band along the room edges
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    const px = m / w * W;
    for (const [x0, y0, x1, y1] of [[0, 0, px, 0], [W, 0, W - px, 0], [0, 0, 0, px], [0, H, 0, H - px]]) {
      const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(110,110,110,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
  }, { srgb: false });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff1e1e, emissiveIntensity: 2.6 });
  const mats = {};
  const mat = (key, p) => mats[key] || (mats[key] = new THREE.MeshStandardMaterial(p));
  const SANS = pickFont(['Montserrat', 'Segoe UI'], 'Arial, sans-serif');
  const SERIF = pickFont(['Times New Roman'], 'Times, serif');
  const SCRIPT = pickFont(['Freestyle Script', 'Brush Script MT', 'Segoe Script'], 'cursive');
  const up = new THREE.Vector3(0, 1, 0);
  const rod = (a, b, r, m, seg = 12) => {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg), m);
    mesh.position.copy(a).add(b).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(up, d.normalize());
    group.add(mesh); return mesh;
  };
  // put a box flat on a wall, its +Z face (and texture) facing into the room; s = position along the wall
  const onWall = (mesh, wall, s, y, off = 0) => {
    const d = (mesh.geometry.parameters.depth || 0) / 2 + off;
    if (wall === '-z') mesh.position.set(s, y, -RZ + d);
    else if (wall === '+z') { mesh.position.set(s, y, RZ - d); mesh.rotation.y = Math.PI; }
    else if (wall === '-x') { mesh.position.set(-RX + d, y, s); mesh.rotation.y = Math.PI / 2; }
    else { mesh.position.set(RX - d, y, s); mesh.rotation.y = -Math.PI / 2; }
    group.add(mesh); return mesh;
  };
  // soft floor shadows under furniture (the key-light shadow map only covers the walker)
  const blobTex = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { srgb: false });
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.8 });
  const blob = (x, z, sx, sz, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), blobMat); m.position.set(x, 0.0008, z); m.rotation.y = ry; m.renderOrder = 1; group.add(m); };

  // ---- shell: floor, walls, ceiling ----------------------------------------------------------------------------
  floorMat.aoMap = edgeAo(2 * RX, 2 * RZ, 0.7); floorMat.aoMapIntensity = 1.0;
  const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(2 * RX, 2 * RZ).rotateX(-Math.PI / 2), floorMat), 0, -0.003, 0);
  floor.receiveShadow = true;
  const wall = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, RH), wallMat); m.position.set(x, RH / 2, z); m.rotation.y = ry; group.add(m); };
  wall(2 * RX, 0, -RZ, 0); wall(2 * RX, 0, RZ, Math.PI); wall(2 * RZ, -RX, 0, Math.PI / 2); wall(2 * RZ, RX, 0, -Math.PI / 2);
  add(box(2 * RX, 0.1, 0.02, baseMat), 0, 0.05, -RZ + 0.01); add(box(2 * RX, 0.1, 0.02, baseMat), 0, 0.05, RZ - 0.01);
  add(box(0.02, 0.1, 2 * RZ, baseMat), -RX + 0.01, 0.05, 0); add(box(0.02, 0.1, 2 * RZ, baseMat), RX - 0.01, 0.05, 0);

  const ceilTex = canvasTex(512, 512, (g, w, h) => {                 // 1.2 m = 2 x 2 acoustic tiles
    g.fillStyle = '#eff0f1'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 14000, ['rgba(120,124,130,0.22)', 'rgba(255,255,255,0.5)'], 0.8, 2);
    g.fillStyle = '#c3c8ce'; g.fillRect(0, 0, w, 4); g.fillRect(0, h / 2 - 2, w, 4); g.fillRect(0, 0, 4, h); g.fillRect(w / 2 - 2, 0, 4, h);
  }, { repeat: [2 * RX / 1.2, 2 * RZ / 1.2] });
  add(new THREE.Mesh(new THREE.PlaneGeometry(2 * RX, 2 * RZ).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 0.95, aoMap: edgeAo(2 * RX, 2 * RZ, 0.5) })), 0, RH, 0);
  const ledGeo = new THREE.PlaneGeometry(0.6, 1.2).rotateX(Math.PI / 2);
  for (const x of [-6, -3.6, -1.2, 1.2, 3.6, 6]) for (const z of [-4.2, -1.4, 1.4, 4.2]) {
    add(new THREE.Mesh(ledGeo, ledMat), x, RH - 0.006, z);
    add(box(0.64, 0.012, 1.24, alu), x, RH - 0.004, z);
  }

  // ---- back wall (-Z): acoustic panels + lab sign ---------------------------------------------------------------
  for (let i = 0; i < 6; i++) add(box(1.15, 1.5, 0.05, panelMat), -3.0 + i * 1.25, 1.45, -RZ + 0.03);
  // sign: the text is measured and fitted, so it can never run off the edge
  const signTex = canvasTex(4096, 720, () => {});
  const drawSign = (img) => {
    const g = signTex.image.getContext('2d'), w = 4096, h = 720, x0 = img ? 700 : 60, maxW = w - x0 - 50;
    g.clearRect(0, 0, w, h);
    if (img) {
      const s = 620, ar = (img.naturalWidth || 1) / (img.naturalHeight || 1), lw = ar >= 1 ? s : s * ar, lh = ar >= 1 ? s / ar : s;
      g.drawImage(img, 40 + (s - lw) / 2, (h - lh) / 2, lw, lh);
    }
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#1f3350'; fitFont(g, 'LABORATORIO DE BIOMECÁNICA', 700, SERIF, 270, maxW); g.fillText('LABORATORIO DE BIOMECÁNICA', x0, 350);
    const sub = 'Análisis de marcha y exoesqueletos  ·  Universidad del Atlántico';
    g.fillStyle = '#4c5e74'; fitFont(g, sub, 500, SANS, 132, maxW); g.fillText(sub, x0 + 8, 545);
    signTex.needsUpdate = true;
  };
  drawSign(null);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, transparent: true, roughness: 0.85 });
  add(new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.809), signMat), 0.2, 2.68, -RZ + 0.02);   // under the truss as seen from eye height
  const logo = new Image();
  logo.onload = () => drawSign(logo);
  logo.src = opts.logo || './UA_Logo_Institucional.svg';

  // ---- back wall, left part: "La Universidad que todos queremos" mural on a navy accent wall -----------------------
  {
    const MW = 4.22, MH = 3.7, R = rng(55);
    const tex = canvasTex(2048, Math.round(2048 * MH / MW), (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, w, h * 0.4); bg.addColorStop(0, '#0f1b45'); bg.addColorStop(1, '#1b2b5e');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      const glow = g.createRadialGradient(w * 0.95, h * 0.2, 10, w * 0.95, h * 0.2, w * 0.7);
      glow.addColorStop(0, 'rgba(90,120,190,0.28)'); glow.addColorStop(1, 'rgba(90,120,190,0)');
      g.fillStyle = glow; g.fillRect(0, 0, w, h);
      // faint line drawing of campus buildings, hills and palms
      g.save(); g.strokeStyle = 'rgba(150,178,230,0.15)'; g.lineWidth = 2.2;
      g.beginPath(); for (let x = 0; x <= w; x += 8) { const y = h * 0.5 - 40 * Math.sin(x / 300) - 25 * Math.sin(x / 97 + 1); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      const ground = h * 0.88;
      for (let bx = -40; bx < w;) {
        const bw = 170 + R() * 260, bh = 170 + R() * 300, by = ground - bh;
        g.strokeRect(bx, by, bw, bh);
        if (R() > 0.5) { g.beginPath(); g.moveTo(bx - 12, by); g.lineTo(bx + bw / 2, by - 40 - R() * 40); g.lineTo(bx + bw + 12, by); g.stroke(); }
        for (let i = 0; i < Math.floor((bw - 20) / 46); i++) for (let j = 0; j < Math.floor(bh / 56) - 1; j++) g.strokeRect(bx + 16 + i * 46, by + 24 + j * 56, 24, 30);
        bx += bw + 24 + R() * 70;
      }
      for (let k = 0; k < 6; k++) {
        const px = 100 + R() * (w - 200), ph = 420 + R() * 260, lean = (R() - 0.5) * 120, tx = px + lean, ty = ground - ph;
        g.beginPath(); g.moveTo(px, ground); g.quadraticCurveTo(px + lean * 0.2, ground - ph * 0.5, tx, ty); g.stroke();
        for (let f = 0; f < 9; f++) { const a = -Math.PI + f / 8 * Math.PI + (R() - 0.5) * 0.3, L = 120 + R() * 70; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(a) * L * 0.6, ty + Math.sin(a) * L * 0.6 - 40, tx + Math.cos(a) * L, ty + Math.sin(a) * L * 0.5 + 50); g.stroke(); }
      }
      g.beginPath(); g.moveTo(0, ground); g.lineTo(w, ground); g.stroke();
      g.restore();
      g.strokeStyle = '#ea6a2c'; g.lineWidth = 7; g.beginPath(); g.arc(w * 1.02, -h * 0.12, w * 0.42, Math.PI * 0.5, Math.PI); g.stroke();
      // lettering as in the university's campaign: bold sans in white, script in orange and white
      const L = 150; g.fillStyle = '#ffffff'; g.textBaseline = 'alphabetic';
      const sU = fitFont(g, 'Universidad', 700, SANS, 400, w - 2 * L), yU = 330 + sU * 0.9;
      g.font = `500 ${sU * 0.62}px ${SANS}`; g.fillText('La', L + 8, 330);
      g.font = `700 ${sU}px ${SANS}`; g.fillText('Universidad', L, yU);
      g.save(); g.translate(L + w * 0.13, yU + sU * 0.78); g.scale(1, 1.25); g.fillStyle = '#ec6b2d'; g.font = `${sU * 1.45}px ${SCRIPT}`; g.fillText('que todos', 0, 0); g.restore();
      g.save(); g.translate(L + w * 0.2, yU + sU * 1.55); g.scale(1, 1.25); g.fillStyle = '#ffffff'; g.font = `${sU * 1.5}px ${SCRIPT}`; g.fillText('queremos', 0, 0); g.restore();
    });
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.08 });
    add(new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), m), -RX + 0.03 + MW / 2, 0.1 + MH / 2, -RZ + 0.006);
  }

  // ---- left wall (-X): frosted windows ---------------------------------------------------------------------------
  const frame = new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.7, roughness: 0.4 });
  for (const z of [-3.2, 0, 3.2]) {
    add(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.0).rotateY(Math.PI / 2), windowMat), -RX + 0.02, 2.0, z);
    add(box(0.06, 0.06, 2.72, frame), -RX + 0.04, 3.03, z); add(box(0.06, 0.06, 2.72, frame), -RX + 0.04, 0.97, z);
    add(box(0.06, 2.12, 0.06, frame), -RX + 0.04, 2.0, z - 1.33); add(box(0.06, 2.12, 0.06, frame), -RX + 0.04, 2.0, z + 1.33);
    add(box(0.04, 2.0, 0.035, frame), -RX + 0.04, 2.0, z);
    add(box(0.22, 0.03, 2.8, new THREE.MeshStandardMaterial({ color: 0xd8dade, roughness: 0.6 })), -RX + 0.11, 0.95, z);
  }

  // ---- right wall (+X): whiteboard + lockers ----------------------------------------------------------------------
  // The writing is a real photograph of a physics-faculty board (Wikimedia Commons, CC BY-SA 4.0; credit and the
  // changes made are in textures/SOURCES.txt): rectified to a head-on view, glare flattened. The photo is 1.888:1 and
  // the board 2:1, so the top and bottom 2.8 % of the photo are cropped by the UV window.
  const boardTex = new THREE.TextureLoader().load(new URL('./textures/whiteboard_krakow_2048.jpg', import.meta.url).href);
  boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.anisotropy = 8;
  boardTex.repeat.set(1, 1024 / 1085); boardTex.offset.set(0, (1 - 1024 / 1085) / 2);
  add(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2).rotateY(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.25 })), RX - 0.02, 1.55, -2.2);
  add(box(0.03, 0.04, 2.48, alu), RX - 0.03, 2.17, -2.2); add(box(0.03, 0.04, 2.48, alu), RX - 0.03, 0.93, -2.2);
  add(box(0.03, 1.28, 0.04, alu), RX - 0.03, 1.55, -3.42); add(box(0.03, 1.28, 0.04, alu), RX - 0.03, 1.55, -0.98);
  add(box(0.08, 0.025, 0.9, alu), RX - 0.06, 0.92, -2.2);
  for (let i = 0; i < 3; i++) {
    const z = 1.6 + i * 0.92;
    add(box(0.5, 2.0, 0.9, lockerMat), RX - 0.26, 1.0, z);
    add(box(0.02, 1.96, 0.008, darkMetal), RX - 0.51, 1.0, z);
    add(box(0.03, 0.18, 0.025, darkMetal), RX - 0.53, 1.05, z + 0.08);
    for (let k = 0; k < 4; k++) add(box(0.005, 0.012, 0.3, darkMetal), RX - 0.515, 1.75 + k * 0.03, z);
  }
  // on the board: a printed gait report held by two magnets; markers and an eraser on the tray
  {
    const R = rng(77);
    const paperTex = canvasTex(512, 724, (g, w, h) => {
      g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1f3350'; g.fillRect(36, 36, w - 72, 46);
      g.fillStyle = '#fff'; g.font = `600 22px ${SANS}`; g.fillText('Reporte de marcha — S07', 50, 66);
      for (let k = 0; k < 2; k++) {
        const y0 = 112 + k * 236; g.strokeStyle = '#a0a4a8'; g.lineWidth = 1; g.strokeRect(40, y0, w - 80, 190);
        g.strokeStyle = k ? '#c0392b' : '#2a5db0'; g.lineWidth = 2.5; g.beginPath();
        for (let i = 0; i <= 100; i++) {
          const u = i / 100, x = 40 + u * (w - 80);
          const v = k ? Math.sin(TAU * (u - 0.1)) * 0.4 : Math.exp(-(((u - 0.72) / 0.11) ** 2)) + 0.25 * Math.exp(-(((u - 0.15) / 0.07) ** 2));
          const y = k ? y0 + 95 - v * 150 : y0 + 170 - v * 130; i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      }
      g.fillStyle = '#9aa0a6'; for (let i = 0; i < 9; i++) g.fillRect(40, 600 + i * 12, (w - 80) * (0.55 + R() * 0.45), 5);
    });
    const paper = add(new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297).rotateY(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.85 })), RX - 0.024, 1.19, -2.23);
    paper.rotation.x = 0.03;
    const magGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.01, 16).rotateZ(Math.PI / 2);
    add(new THREE.Mesh(magGeo, mat('magRed', { color: 0xc4161c, roughness: 0.4 })), RX - 0.03, 1.315, -2.3);
    add(new THREE.Mesh(magGeo, mat('magBlue', { color: 0x1f5fb3, roughness: 0.4 })), RX - 0.03, 1.32, -2.155);
    const capCols = [0x1e3d8f, 0xc3282b, 0x23272c];
    capCols.forEach((c, i) => {
      const zc = -2.6 + i * 0.16, bodyM = mat('markerBody', { color: 0xeeeeee, roughness: 0.4 });
      const b = add(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.1, 12).rotateX(Math.PI / 2), bodyM), RX - 0.06, 0.9415, zc);
      const cap = add(new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.035, 12).rotateX(Math.PI / 2), mat('cap' + i, { color: c, roughness: 0.4 })), RX - 0.06, 0.9415, zc + 0.065);
      b.rotation.y = cap.rotation.y = (R() - 0.5) * 0.2;
    });
    add(box(0.05, 0.03, 0.14, mat('eraserTop', { color: 0x1f3350, roughness: 0.5 })), RX - 0.06, 0.95, -1.95);
    add(box(0.05, 0.012, 0.14, mat('felt', { color: 0x55595e, roughness: 1 })), RX - 0.06, 0.939, -1.95);
  }
  // wall clock above the board, showing the real time
  const hands = {};
  {
    const face = canvasTex(512, 512, (g) => {
      g.fillStyle = '#fbfbfb'; g.beginPath(); g.arc(256, 256, 252, 0, TAU); g.fill();
      g.fillStyle = '#1a1a1a'; g.strokeStyle = '#1a1a1a'; g.font = `600 56px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU; g.fillText(String(i), 256 + Math.sin(a) * 186, 256 - Math.cos(a) * 186); }
      for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, r0 = i % 5 ? 232 : 220; g.lineWidth = i % 5 ? 3 : 7; g.beginPath(); g.moveTo(256 + Math.sin(a) * r0, 256 - Math.cos(a) * r0); g.lineTo(256 + Math.sin(a) * 246, 256 - Math.cos(a) * 246); g.stroke(); }
    });
    const cz = -2.2, cy = 2.62;
    add(new THREE.Mesh(new THREE.CircleGeometry(0.17, 48).rotateY(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: face, roughness: 0.3 })), RX - 0.033, cy, cz);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 48).rotateZ(Math.PI / 2), blackPlastic), RX - 0.014, cy, cz);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 8, 48).rotateY(Math.PI / 2), blackPlastic), RX - 0.033, cy, cz);
    for (const [k, L, wd, x, m] of [['h', 0.09, 0.016, 0.036, blackPlastic], ['m', 0.14, 0.01, 0.039, blackPlastic], ['s', 0.15, 0.004, 0.042, mat('red', { color: 0xc4161c, roughness: 0.35 })]]) {
      const pivot = new THREE.Group(); pivot.position.set(RX - x, cy, cz); group.add(pivot);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.003, L, wd).translate(0, L / 2 - 0.02, 0), m);
      hand.userData.dyn = true; pivot.add(hand); hands[k] = pivot;
    }
  }
  // feedback TV in front of the treadmill (the walker sees it): live stick figure and joint angles
  const tvC = document.createElement('canvas'); tvC.width = 1024; tvC.height = 576;
  const tvTex = new THREE.CanvasTexture(tvC); tvTex.colorSpace = THREE.SRGBColorSpace; tvTex.anisotropy = 8;
  onWall(box(1.48, 0.86, 0.05, blackPlastic), '+x', 0, 1.75);
  onWall(box(1.42, 0.8, 0.002, new THREE.MeshBasicMaterial({ map: tvTex })), '+x', 0, 1.75, 0.05);

  // ---- front wall (+Z): door, exit sign, extinguisher -------------------------------------------------------------
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a7553, roughness: 0.55 });
  add(box(1.0, 2.1, 0.05, wood), -5.0, 1.05, RZ - 0.03);
  add(box(1.12, 0.06, 0.07, frame), -5.0, 2.13, RZ - 0.03); add(box(0.06, 2.13, 0.07, frame), -5.53, 1.065, RZ - 0.03); add(box(0.06, 2.13, 0.07, frame), -4.47, 1.065, RZ - 0.03);
  add(box(0.16, 0.025, 0.05, chrome), -4.62, 1.02, RZ - 0.08);
  const exitTex = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#0d8a3e'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '700 54px Arial'; g.fillText('SALIDA', 36, 68); });
  add(new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.135).rotateY(Math.PI), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: exitTex, emissiveIntensity: 1.1 })), -5.0, 2.4, RZ - 0.02);
  const red = new THREE.MeshStandardMaterial({ color: 0xb3121b, roughness: 0.35, metalness: 0.2 });
  add(cyl(0.075, 0.5, red), -3.9, 0.55, RZ - 0.12); add(cyl(0.03, 0.08, blackPlastic), -3.9, 0.84, RZ - 0.12);

  // ---- force-plate walkway (z = -2.4) -----------------------------------------------------------------------------
  const rubber = new THREE.MeshStandardMaterial({ color: 0x7b8591, roughness: 0.8 });
  add(new THREE.Mesh(new THREE.PlaneGeometry(9, 1.0).rotateX(-Math.PI / 2), rubber), -0.5, -0.0022, -2.4).receiveShadow = true;
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.85, roughness: 0.42 });
  for (let i = 0; i < 4; i++) {
    const x = -1.9 + i * 0.64;
    add(new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42).rotateX(-Math.PI / 2), blackPlastic), x, -0.0018, -2.4 + (i % 2 ? 0.12 : -0.12));
    add(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4).rotateX(-Math.PI / 2), plateMat), x, -0.0014, -2.4 + (i % 2 ? 0.12 : -0.12)).receiveShadow = true;
  }

  // ---- body-weight-support rail over the treadmill ----------------------------------------------------------------
  add(box(4.2, 0.12, 0.1, alu), 0, RH - 0.07, 0);
  add(box(0.32, 0.16, 0.22, darkMetal), 0.3, RH - 0.21, 0);
  for (const x of [-1.9, 1.9]) add(box(0.06, 0.06, 0.4, alu), x, RH - 0.03, 0);

  // ---- motion-capture truss + cameras -----------------------------------------------------------------------------
  const TY = 3.12, S = 0.29, TX = 5.6, TZ = 4.4;
  const chordGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 10), laceGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 6);
  const chords = [], laces = [];
  const tmpQ = new THREE.Quaternion();
  const bar = (list, a, b) => {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    tmpQ.setFromUnitVectors(up, d.normalize());
    list.push(new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), tmpQ.clone(), new THREE.Vector3(1, len, 1)));
  };
  const corners = [[-TX, -TZ], [TX, -TZ], [TX, TZ], [-TX, TZ]];
  for (let s = 0; s < 4; s++) {
    const [x0, z0] = corners[s], [x1, z1] = corners[(s + 1) % 4];
    const P0 = new THREE.Vector3(x0, TY, z0), P1 = new THREE.Vector3(x1, TY, z1);
    const dir = new THREE.Vector3().subVectors(P1, P0), L = dir.length(); dir.normalize();
    const u = new THREE.Vector3(-dir.z, 0, dir.x), v = up;
    const ch = (i, j, t) => P0.clone().addScaledVector(dir, t).addScaledVector(u, i * S / 2).addScaledVector(v, j * S / 2);
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bar(chords, ch(i, j, -S / 2), ch(i, j, L + S / 2));
    const n = Math.floor(L / S);
    for (const [a, b] of [[[-1, 1], [1, 1]], [[-1, -1], [1, -1]], [[-1, -1], [-1, 1]], [[1, -1], [1, 1]]]) {
      for (let k = 0; k < n; k++) {
        const A = k % 2 ? a : b, B = k % 2 ? b : a;
        bar(laces, ch(A[0], A[1], k * S), ch(B[0], B[1], (k + 1) * S));
      }
    }
  }
  const inst = (geo, mats, list) => { const m = new THREE.InstancedMesh(geo, mats, list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; group.add(m); return m; };
  inst(chordGeo, alu, chords); inst(laceGeo, alu, laces);
  for (const [x, z] of [...corners, [0, -TZ], [0, TZ]]) add(cyl(0.012, RH - TY - S / 2, chrome, 8), x, (RH + TY + S / 2) / 2, z);
  const camTarget = new THREE.Vector3(0, 0.9, 0);
  const camSpots = [...corners, [-2.8, -TZ], [2.8, -TZ], [-2.8, TZ], [2.8, TZ], [-TX, 0], [TX, 0], [0, -TZ], [0, TZ]];
  const bodyGeo = new THREE.BoxGeometry(0.13, 0.115, 0.19), lensGeo = new THREE.CylinderGeometry(0.034, 0.036, 0.03, 20).rotateX(Math.PI / 2);
  const ringGeo = new THREE.TorusGeometry(0.05, 0.0075, 8, 28);
  for (const [x, z] of camSpots) {
    const cam = new THREE.Group();
    cam.position.set(x * 0.985, TY - S / 2 - 0.16, z * 0.985);
    cam.add(new THREE.Mesh(bodyGeo, darkMetal));
    const lens = new THREE.Mesh(lensGeo, blackPlastic); lens.position.z = 0.108; cam.add(lens);
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.z = 0.1; cam.add(ring);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.01, 0.15), blackPlastic); fin.position.set(0, 0.062, -0.01); cam.add(fin);
    cam.lookAt(camTarget);
    group.add(cam);
    add(cyl(0.012, 0.11, darkMetal, 8), x * 0.985, TY - S / 2 - 0.055, z * 0.985);
  }

  // ---- parallel bars on a maple platform (x = 4.6, z = 3.8) -------------------------------------------------------
  const maple = new THREE.MeshStandardMaterial({ map: canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#caa47c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(120,80,40,${0.05 + Math.random() * 0.08})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 6 * Math.random(), w * 0.6, y - 6 * Math.random(), w, y); g.stroke(); }
  }), roughness: 0.55 });
  add(box(4.4, 0.05, 1.1, maple), 4.6, 0.025, 3.8);
  for (const dz of [-0.3, 0.3]) {
    const rail = add(cyl(0.019, 4.0, chrome, 16), 4.6, 1.0, 3.8 + dz); rail.rotation.z = Math.PI / 2;
    for (const dx of [-1.9, -0.63, 0.63, 1.9]) { add(cyl(0.024, 0.95, alu), 4.6 + dx, 0.525, 3.8 + dz); add(cyl(0.06, 0.012, darkMetal, 20), 4.6 + dx, 0.056, 3.8 + dz); }
  }

  // ---- sagittal video camera on a tripod (x = -0.8, z = 5.2) ------------------------------------------------------
  {
    const t = new THREE.Group(); t.position.set(-0.8, 0, 5.2);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094, leg = cyl(0.011, 1.12, darkMetal, 8);
      leg.position.set(Math.cos(a) * 0.18, 0.54, Math.sin(a) * 0.18); leg.rotation.set(-Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32); t.add(leg);
    }
    const col = cyl(0.016, 0.3, darkMetal, 10); col.position.y = 1.18; t.add(col);
    const body = box(0.11, 0.1, 0.2, blackPlastic); body.position.y = 1.39; t.add(body);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.08, 20).rotateX(Math.PI / 2), blackPlastic); lens.position.set(0, 1.39, 0.14); t.add(lens);
    t.lookAt(0, 0, 0);
    group.add(t);
  }

  // ---- operator desk with live-gait monitors (x = -4.6, z = -4.3, facing the treadmill) ---------------------------
  const desk = new THREE.Group(); desk.position.set(-4.6, 0, -4.3); desk.rotation.y = Math.atan2(4.6, 4.3);
  const dAdd = (m, x, y, z) => { m.position.set(x, y, z); desk.add(m); return m; };
  const laminate = new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.45 });
  dAdd(box(1.8, 0.03, 0.8, laminate), 0, 0.74, 0);
  for (const x of [-0.86, 0.86]) dAdd(box(0.05, 0.725, 0.72, darkMetal), x, 0.3625, 0);
  dAdd(box(1.7, 0.36, 0.02, darkMetal), 0, 0.5, -0.36);
  const screens = [];
  for (const [x, ry] of [[-0.34, 0.2], [0.34, -0.2]]) {
    const mon = new THREE.Group(); mon.position.set(x, 0.755, -0.18); mon.rotation.y = ry;
    const base = box(0.24, 0.012, 0.18, blackPlastic); base.position.y = 0.006; mon.add(base);
    const neck = box(0.05, 0.3, 0.03, blackPlastic); neck.position.set(0, 0.16, -0.04); mon.add(neck);
    const bezel = box(0.63, 0.375, 0.025, blackPlastic); bezel.position.set(0, 0.42, -0.02); mon.add(bezel);
    const c = document.createElement('canvas'); c.width = 768; c.height = 432;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3375), new THREE.MeshBasicMaterial({ map: tex }));
    scr.position.set(0, 0.42, -0.006); mon.add(scr);
    desk.add(mon);
    screens.push({ c, tex });
  }
  dAdd(box(0.44, 0.02, 0.14, blackPlastic), 0, 0.765, 0.12);
  dAdd(box(0.06, 0.02, 0.1, blackPlastic), 0.36, 0.765, 0.14);
  dAdd(box(0.2, 0.45, 0.45, darkMetal), 0.62, 0.225, -0.08);
  const chair = new THREE.Group(); chair.position.set(0.1, 0, 0.72); chair.rotation.y = 2.9;
  for (let i = 0; i < 5; i++) { const a = i * 1.2566, leg = box(0.32, 0.03, 0.04, blackPlastic); leg.position.set(Math.cos(a) * 0.16, 0.06, Math.sin(a) * 0.16); leg.rotation.y = -a; chair.add(leg); }
  const gas = cyl(0.025, 0.36, chrome, 10); gas.position.y = 0.25; chair.add(gas);
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.9 });
  const seat = box(0.48, 0.08, 0.46, seatMat); seat.position.y = 0.47; chair.add(seat);
  const back = box(0.45, 0.52, 0.06, seatMat); back.position.set(0, 0.84, -0.22); back.rotation.x = -0.12; chair.add(back);
  desk.add(chair);
  group.add(desk);

  blob(-4.6, -4.3, 2.4, 1.4, desk.rotation.y); blob(RX - 0.3, 2.52, 0.9, 3.2); blob(4.6, 3.8, 4.9, 1.6); blob(-0.8, 5.2, 0.8, 0.8);

  // ---- floor markings: hazard tape round the treadmill, start/stop lines and 0.5 m ticks on the walkway ------------
  const hazardTex = canvasTex(64, 32, (g, w, h) => {
    g.fillStyle = '#f2c500'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a1a1a';
    for (let x = -h; x < w + h; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill(); }
  });
  hazardTex.wrapS = THREE.RepeatWrapping;
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.6 });
  const whiteTape = mat('whiteTape', { color: 0xf4f4f2, roughness: 0.55 });
  const tape = (len, wd, x, z, alongZ, m, period = 0) => {
    const geo = new THREE.PlaneGeometry(len, wd).rotateX(-Math.PI / 2);
    if (period) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / period); }
    const t = add(new THREE.Mesh(geo, m), x, 0.0006, z); if (alongZ) t.rotation.y = Math.PI / 2; t.receiveShadow = true; return t;
  };
  { const ex = 1.7, ez = 0.95;
    tape(2 * ex + 0.05, 0.05, 0, -ez, false, hazardMat, 0.2); tape(2 * ex + 0.05, 0.05, 0, ez, false, hazardMat, 0.2);
    tape(2 * ez - 0.05, 0.05, -ex, 0, true, hazardMat, 0.2); tape(2 * ez - 0.05, 0.05, ex, 0, true, hazardMat, 0.2); }
  tape(1.0, 0.05, -4.85, -2.4, true, whiteTape); tape(1.0, 0.05, 3.85, -2.4, true, whiteTape);
  for (let x = -4.5; x <= 3.51; x += 0.5) tape(0.08, 0.02, x, -1.945, true, whiteTape);

  // ---- treadmill control pedestal with emergency stop ------------------------------------------------------------
  const yellow = mat('yellow', { color: 0xf2c500, roughness: 0.5 }), redM = mat('red', { color: 0xc4161c, roughness: 0.35 });
  {
    const ped = new THREE.Group(); ped.position.set(1.5, 0, -0.78);
    const base = box(0.3, 0.02, 0.3, darkMetal); base.position.y = 0.01; ped.add(base);
    const post = cyl(0.025, 0.95, alu); post.position.y = 0.485; ped.add(post);
    const head = new THREE.Group(); head.position.y = 1.0; head.rotation.set(-0.7, -Math.PI / 2, 0, 'YXZ'); ped.add(head);
    head.add(box(0.32, 0.2, 0.05, blackPlastic));
    const scrTex = canvasTex(256, 128, (g) => {
      g.fillStyle = '#06121f'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#4fc3ff'; g.font = `600 46px ${SANS}`; g.fillText('0.46', 18, 70);
      g.font = `24px ${SANS}`; g.fillText('m/s', 140, 70); g.fillStyle = '#7f8c99'; g.font = `20px ${SANS}`; g.fillText('BANDA  I | D', 18, 108);
    });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), new THREE.MeshBasicMaterial({ map: scrTex })); scr.position.set(-0.05, 0.02, 0.026); head.add(scr);
    const ring = box(0.08, 0.08, 0.012, yellow); ring.position.set(0.1, 0, 0.031); head.add(ring);
    const stop = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.03, 20).rotateX(Math.PI / 2), redM); stop.position.set(0.1, 0, 0.052); head.add(stop);
    group.add(ped);
    blob(1.5, -0.78, 0.5, 0.5);
  }
  // cable cover from the treadmill to the desk
  {
    const base = mat('cableBase', { color: 0x1d1f22, roughness: 0.8 });
    const cover = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), a = -Math.atan2(z1 - z0, x1 - x0);
      add(box(L, 0.012, 0.13, base), (x0 + x1) / 2, 0.006, (z0 + z1) / 2).rotation.y = a;
      add(box(L, 0.004, 0.05, yellow), (x0 + x1) / 2, 0.014, (z0 + z1) / 2).rotation.y = a;
    };
    cover(-1.3, 0.25, -5.565, 0.25); cover(-5.5, 0.315, -5.5, -3.55);
  }

  // ---- harness hanging from the body-weight-support trolley --------------------------------------------------------
  {
    const strap = mat('strap', { color: 0x1b1d20, roughness: 0.9 });
    add(box(0.035, 0.75, 0.004, strap), 0.3, RH - 0.29 - 0.375, 0);
    add(cyl(0.016, 0.52, darkMetal, 12), 0.3, 2.74, 0).rotation.x = Math.PI / 2;
    for (const dz of [-0.24, 0.24]) { add(box(0.03, 0.32, 0.004, strap), 0.3, 2.57, dz); add(new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 6, 16), alu), 0.3, 2.405, dz); }
  }

  // ---- instrument cart by the desk: EMG laptop, base station, markers, T-wand -------------------------------------
  {
    const c = new THREE.Group(); c.position.set(-2.95, 0, -5.25); c.rotation.y = 0.25;
    const cA = (m, x, y, z) => { m.position.set(x, y, z); c.add(m); return m; };
    const grey = mat('cartGrey', { color: 0xd5d9dd, roughness: 0.5, metalness: 0.2 });
    for (const y of [0.32, 0.84]) cA(box(0.66, 0.025, 0.46, grey), 0, y, 0);
    for (const [x, z] of [[-0.31, -0.21], [0.31, -0.21], [-0.31, 0.21], [0.31, 0.21]]) {
      cA(cyl(0.012, 0.8, alu, 8), x, 0.47, z);
      cA(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 14).rotateX(Math.PI / 2), blackPlastic), x, 0.035, z);
    }
    cA(cyl(0.011, 0.44, alu, 8), 0.37, 0.96, 0).rotation.x = Math.PI / 2;
    for (const z of [-0.2, 0.2]) cA(box(0.05, 0.012, 0.012, alu), 0.345, 0.96, z);
    cA(box(0.33, 0.018, 0.23, darkMetal), -0.08, 0.862, 0.02);
    const lid = new THREE.Group(); lid.position.set(-0.08, 0.871, -0.095); lid.rotation.x = -0.32; c.add(lid);
    const lscr = box(0.33, 0.22, 0.008, darkMetal); lscr.position.y = 0.11; lid.add(lscr);
    const emgTex = canvasTex(512, 320, (g, w, h) => {
      const R = rng(9), cols = ['#5fd38d', '#ffd166', '#4fa3ff', '#ff6b57'], on = [0.15, 0.35, 0.05, 0.6];
      g.fillStyle = '#0b1118'; g.fillRect(0, 0, w, h);
      ['TA', 'GM', 'VL', 'RF'].forEach((n, k) => {
        const y0 = 45 + k * 72; g.fillStyle = '#7f8c99'; g.font = `16px ${SANS}`; g.fillText(n, 8, y0 + 5);
        g.strokeStyle = cols[k]; g.lineWidth = 1.2; g.beginPath();
        for (let x = 40; x < w - 8; x++) { const u = (x - 40) / (w - 48), a = Math.exp(-((((u * 2) % 1 - on[k]) / 0.09) ** 2)), y = y0 + (R() - 0.5) * (6 + 44 * a); x > 40 ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
      });
    });
    const ls = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.195), new THREE.MeshBasicMaterial({ map: emgTex })); ls.position.set(0, 0.11, 0.0045); lid.add(ls);
    cA(box(0.24, 0.07, 0.17, mat('emgBox', { color: 0x3a3f46, roughness: 0.5 })), 0.19, 0.8875, -0.02);
    const ledG = mat('ledGreen', { color: 0x002200, emissive: 0x33ff66, emissiveIntensity: 2 });
    for (let i = 0; i < 4; i++) cA(box(0.008, 0.008, 0.003, ledG), 0.12 + i * 0.03, 0.9, 0.0665);
    cA(new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.015, 8, 20).rotateX(Math.PI / 2), mat('tapeRoll', { color: 0xf0f0ea, roughness: 0.7 })), 0.22, 0.868, 0.16);
    cA(box(0.1, 0.04, 0.07, mat('cardboard', { color: 0xb08a5a, roughness: 0.85 })), -0.25, 0.873, 0.17);
    const mk = mat('reflMarker', { color: 0xc9cdd2, roughness: 0.55, metalness: 0.15 }), mkGeo = new THREE.SphereGeometry(0.007, 12, 8);
    for (let i = 0; i < 5; i++) cA(new THREE.Mesh(mkGeo, mk), -0.285 + (i % 3) * 0.025, 0.899, 0.155 + Math.floor(i / 3) * 0.025);
    cA(box(0.5, 0.14, 0.32, blackPlastic), 0, 0.4025, 0);
    // calibration T-wand lying on the case
    cA(cyl(0.011, 0.4, darkMetal, 8), 0.02, 0.485, 0).rotation.z = Math.PI / 2;
    cA(cyl(0.009, 0.5, darkMetal, 8), 0.22, 0.485, 0).rotation.x = Math.PI / 2;
    const bigMk = new THREE.SphereGeometry(0.0125, 14, 10);
    for (const z of [-0.24, -0.08, 0.24]) cA(new THREE.Mesh(bigMk, mk), 0.22, 0.5, z);
    group.add(c);
    blob(-2.95, -5.25, 0.9, 0.7, 0.25);
  }

  // ---- calibration L-frame left on the corner of the first force plate --------------------------------------------
  {
    const black = mat('anodBlack', { color: 0x1c1e22, roughness: 0.45, metalness: 0.5 }), mk = mats.reflMarker;
    const x0 = -2.17, z0 = -2.69;
    add(box(0.42, 0.012, 0.03, black), x0 + 0.21, 0.006, z0);
    add(box(0.03, 0.012, 0.32, black), x0, 0.006, z0 + 0.16);
    const mkGeo = new THREE.SphereGeometry(0.0125, 14, 10);
    for (const [dx, dz] of [[0, 0], [0.2, 0], [0.4, 0], [0, 0.3]]) { add(cyl(0.003, 0.03, black, 6), x0 + dx, 0.027, z0 + dz); add(new THREE.Mesh(mkGeo, mk), x0 + dx, 0.05, z0 + dz); }
  }

  // ---- rehab stairs with handrails along the back wall (right part) -----------------------------------------------
  {
    const x0 = 4.45, x1 = 7.35, zc = -5.92, W = 0.8, rise = 0.15, run = 0.3, N = 4;
    const body = mat('stairBody', { color: 0xdfe2e6, roughness: 0.6 }), nose = mat('nose', { color: 0x2b2e33, roughness: 0.9 });
    for (let i = 0; i < N; i++) add(box(x1 - x0 - 2 * i * run, rise, W, body), (x0 + x1) / 2, (i + 0.5) * rise, zc);
    for (let i = 0; i < N - 1; i++) {
      const y = (i + 1) * rise + 0.004;
      for (const xa of [x0 + i * run, x1 - (i + 1) * run]) add(box(run, 0.008, W, maple), xa + run / 2, y, zc);
      add(box(0.04, 0.01, W, nose), x0 + i * run + 0.02, y + 0.001, zc); add(box(0.04, 0.01, W, nose), x1 - i * run - 0.02, y + 0.001, zc);
    }
    add(box(x1 - x0 - 2 * (N - 1) * run, 0.008, W, maple), (x0 + x1) / 2, N * rise + 0.004, zc);
    const railY = (x) => 0.9 + Math.min(N * rise, Math.max(0, Math.min(x - x0, x1 - x) * rise / run));
    const posts = [x0 + 0.1, x0 + N * run, x1 - N * run, x1 - 0.1];
    for (const z of [zc - W / 2 - 0.04, zc + W / 2 + 0.04]) {
      const tops = posts.map((x) => new THREE.Vector3(x, railY(x), z));
      for (const t of tops) rod(new THREE.Vector3(t.x, 0, z), t, 0.018, alu);
      for (let i = 0; i < tops.length - 1; i++) rod(tops[i], tops[i + 1], 0.02, chrome);
    }
    blob((x0 + x1) / 2, zc, 3.4, 1.3);
  }
  // split air-conditioner above the stairs
  {
    const acW = mat('acWhite', { color: 0xf3f4f5, roughness: 0.35 });
    onWall(box(1.0, 0.3, 0.23, acW), '-z', 5.9, 3.28);
    onWall(box(0.86, 0.025, 0.005, mat('acSlot', { color: 0x30353b, roughness: 0.6 })), '-z', 5.9, 3.17, 0.23);
    onWall(box(0.05, 0.016, 0.003, mat('acLed', { color: 0x001018, emissive: 0x38d0ff, emissiveIntensity: 1.5 })), '-z', 6.26, 3.32, 0.23);
  }

  // ---- exam table, step stool, exercise balls, crutches (front wall, right part) ----------------------------------
  {
    const t = new THREE.Group(); t.position.set(3.65, 0, 5.92);
    const tA = (m, x, y, z) => { m.position.set(x, y, z); t.add(m); return m; };
    const vinyl = new THREE.MeshPhysicalMaterial({ color: 0x24525e, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.4 });
    const paperM = mat('paperRoll', { color: 0xf4f4f0, roughness: 0.9 });
    tA(box(1.4, 0.08, 0.66, vinyl), -0.25, 0.68, 0);
    tA(box(0.55, 0.08, 0.66, vinyl), 0.72, 0.76, 0).rotation.z = 0.32;
    tA(box(1.38, 0.004, 0.5, paperM), -0.25, 0.722, 0);
    tA(box(1.9, 0.06, 0.6, mat('frameW', { color: 0xe9ebee, roughness: 0.5, metalness: 0.3 })), 0, 0.61, 0);
    for (const [x, z] of [[-0.88, -0.26], [0.88, -0.26], [-0.88, 0.26], [0.88, 0.26]]) { tA(cyl(0.022, 0.58, chrome, 12), x, 0.29, z); tA(cyl(0.03, 0.02, blackPlastic, 12), x, 0.01, z); }
    tA(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.52, 16).rotateX(Math.PI / 2), paperM), -0.98, 0.62, 0);
    group.add(t);
    const stoolM = mat('stool', { color: 0xd9dcdf, roughness: 0.55 });
    add(box(0.4, 0.2, 0.36, stoolM), 2.35, 0.1, 5.7); add(box(0.4, 0.2, 0.18, stoolM), 2.35, 0.3, 5.79);
    add(box(0.38, 0.006, 0.34, mats.nose), 2.35, 0.203, 5.7);
    blob(3.65, 5.92, 2.3, 1.0); blob(2.35, 5.72, 0.6, 0.55);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.33, 32, 20), new THREE.MeshPhysicalMaterial({ color: 0x2f62c4, roughness: 0.35, clearcoat: 0.5 })), 5.75, 0.33, 5.7);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.27, 32, 20), new THREE.MeshPhysicalMaterial({ color: 0xe0602a, roughness: 0.35, clearcoat: 0.5 })), 6.45, 0.27, 6.05);
    blob(5.75, 5.7, 0.9, 0.9); blob(6.45, 6.05, 0.75, 0.75);
    const grip = mat('grip', { color: 0x222428, roughness: 0.8 }), cuffM = mat('cuff', { color: 0x6c737a, roughness: 0.5 });
    for (const dx of [0, 0.13]) {
      const cr = new THREE.Group(); cr.position.set(7.0 + dx, 0, 6.24); cr.rotation.x = 0.19;
      const crA = (m, x, y, z) => { m.position.set(x, y, z); cr.add(m); return m; };
      crA(cyl(0.011, 1.0, alu, 10), 0, 0.52, 0); crA(cyl(0.016, 0.04, grip, 10), 0, 0.02, 0);
      crA(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 10).rotateX(Math.PI / 2), grip), 0, 0.78, -0.06);
      crA(cyl(0.009, 0.16, alu, 8), 0, 1.06, 0);
      crA(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 16, Math.PI * 1.2).rotateX(Math.PI / 2), cuffM), 0, 1.13, 0.02);
      group.add(cr);
    }
  }

  // ---- shelving with boxes, bins and binders (front wall, left of the tripod) -------------------------------------
  {
    const sh = new THREE.Group(); sh.position.set(-2.55, 0, 6.27);
    const sA = (m, x, y, z) => { m.position.set(x, y, z); sh.add(m); return m; };
    const W = 1.2, D = 0.4, H = 1.85, R = rng(31);
    for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) sA(box(0.03, H, 0.03, darkMetal), x, H / 2, z);
    const shelfM = mat('shelf', { color: 0xc9cdd1, roughness: 0.5, metalness: 0.4 }), card = mats.cardboard, label = mat('label', { color: 0xf5f5f0, roughness: 0.8 });
    const bins = [mat('binBlue', { color: 0x2d5fa8, roughness: 0.5 }), mat('binGreyS', { color: 0x8a9096, roughness: 0.5 })];
    const binder = [0x1f3350, 0xb3121b, 0x2e7d32, 0xe8692c, 0x444a52].map((c, i) => mat('binder' + i, { color: c, roughness: 0.55 }));
    for (let k = 0; k < 4; k++) {
      const y = 0.08 + k * 0.56; sA(box(W, 0.02, D, shelfM), 0, y, 0);
      if (k === 3) { sA(box(0.4, 0.22, 0.32, card), -0.3, y + 0.12, 0); sA(box(0.3, 0.16, 0.3, card), 0.2, y + 0.09, 0.02); continue; }
      for (let x = -W / 2 + 0.04; x < W / 2 - 0.14;) {
        const r = R();
        if (r < 0.35) {
          const n = 3 + Math.floor(R() * 5);
          for (let i = 0; i < n && x < W / 2 - 0.06; i++, x += 0.052) sA(box(0.05, 0.31, 0.27, binder[Math.floor(R() * 5)]), x + 0.025, y + 0.165, 0.03);
          x += 0.02;
        } else {
          const isBin = r > 0.7, bw = isBin ? 0.3 : 0.25 + R() * 0.15, bh = isBin ? 0.15 + R() * 0.05 : 0.18 + R() * 0.12;
          if (x + bw > W / 2 - 0.02) break;
          sA(box(bw, bh, 0.32, isBin ? bins[Math.floor(R() * 2)] : card), x + bw / 2, y + 0.01 + bh / 2, 0);
          sA(box(0.12, 0.05, 0.003, label), x + bw / 2, y + 0.01 + bh * 0.55, -0.162);
          x += bw + 0.02;
        }
      }
    }
    group.add(sh);
    blob(-2.55, 6.27, 1.5, 0.7);
  }

  // ---- by the door: bins, sanitizer, light switch, fire alarm --------------------------------------------------------
  add(cyl(0.17, 0.46, mat('binG', { color: 0x6d747b, roughness: 0.5 }), 20), -6.15, 0.23, 6.15);
  add(cyl(0.17, 0.46, mat('binB', { color: 0x1f5fb3, roughness: 0.5 }), 20), -6.55, 0.23, 6.15);
  for (const x of [-6.15, -6.55]) add(cyl(0.155, 0.004, blackPlastic, 20), x, 0.462, 6.15);
  blob(-6.35, 6.15, 1.0, 0.6);
  const white = mat('white', { color: 0xf2f3f4, roughness: 0.4 });
  onWall(box(0.12, 0.24, 0.1, white), '+z', -5.95, 1.25);
  onWall(box(0.06, 0.08, 0.004, mat('smoke', { color: 0x6b7a88, roughness: 0.2 })), '+z', -5.95, 1.28, 0.1);
  onWall(box(0.08, 0.12, 0.012, white), '+z', -5.75, 1.2);
  onWall(box(0.1, 0.13, 0.04, redM), '+z', -3.9, 1.35);
  // outlets
  for (const [wl, s] of [['-z', -5.0], ['-z', -1.5], ['-z', 2.5], ['+z', -1.2], ['+z', 1.8], ['+z', 5.0], ['-x', -1.6], ['-x', 1.6], ['+x', -4.5], ['+x', 4.6]]) onWall(box(0.08, 0.12, 0.012, white), wl, s, 0.32);
  // ceiling: smoke detectors and air vents
  for (const [x, z] of [[2.4, 2.8], [-2.4, -2.8], [-4.8, 2.8], [4.8, -2.8]]) add(cyl(0.065, 0.03, white, 20), x, RH - 0.015, z);
  const ventTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#e6e8ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#7d848b'; for (let y = 12; y < h - 8; y += 9) g.fillRect(10, y, w - 20, 4); });
  for (const [x, z] of [[0, 2.8], [0, -2.8], [-4.8, 0], [4.8, 0]]) add(box(0.6, 0.01, 0.6, new THREE.MeshStandardMaterial({ map: ventTex, roughness: 0.6 })), x, RH - 0.005, z);

  // ---- posters, calendar and cork board ------------------------------------------------------------------------------
  const printTex = (w, h, draw) => canvasTex(w, h, draw);
  {
    // gait-phase poster: eight stick figures, reference leg dark, other leg grey
    const tex = printTex(2048, 1182, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1f3350'; g.textAlign = 'center'; fitFont(g, 'FASES DEL CICLO DE LA MARCHA', 700, SANS, 92, w - 200); g.fillText('FASES DEL CICLO DE LA MARCHA', w / 2, 120);
      const ph = [[30, 5, 0], [25, 18, -5], [5, 5, 5], [-10, 5, 10], [-5, 40, -15], [15, 60, -5], [30, 30, 0], [30, 5, 0]];
      const names = [['Contacto', 'inicial'], ['Respuesta', 'a la carga'], ['Apoyo', 'medio'], ['Apoyo', 'terminal'], ['Pre-', 'balanceo'], ['Balanceo', 'inicial'], ['Balanceo', 'medio'], ['Balanceo', 'terminal']];
      const pct = ['0–2 %', '2–12 %', '12–31 %', '31–50 %', '50–62 %', '62–75 %', '75–87 %', '87–100 %'];
      for (let i = 0; i < 8; i++) {
        const x = 128 + i * 256, y = 380;
        drawFigure(g, x, y, 300, [ph[(i + 4) % 8], ph[i]], ['#b9c0c8', '#1f3350', '#1f3350'], 11);
        g.fillStyle = '#1f3350'; g.font = `600 40px ${SANS}`; g.fillText(names[i][0], x, 740); g.fillText(names[i][1], x, 790);
        g.fillStyle = '#6b7685'; g.font = `500 34px ${SANS}`; g.fillText(pct[i], x, 845);
      }
      g.fillStyle = '#1f3350'; g.fillRect(60, 900, (w - 120) * 0.62, 70); g.fillStyle = '#e8692c'; g.fillRect(60 + (w - 120) * 0.62, 900, (w - 120) * 0.38, 70);
      g.fillStyle = '#fff'; g.font = `700 42px ${SANS}`; g.fillText('APOYO 62 %', 60 + (w - 120) * 0.31, 950); g.fillText('BALANCEO 38 %', 60 + (w - 120) * 0.81, 950);
      g.fillStyle = '#8a94a0'; g.font = `400 30px ${SANS}`; g.fillText('Perry & Burnfield, Gait Analysis: Normal and Pathological Function (2010)', w / 2, 1080);
    });
    onWall(box(1.3, 0.75, 0.004, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 })), '+z', 0.7, 1.6);
    // lab rules poster over the exam table
    const rules = printTex(1024, 1434, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e8692c'; g.fillRect(0, 0, w, 210); g.fillStyle = '#fff'; g.textAlign = 'center';
      fitFont(g, 'NORMAS DEL LABORATORIO', 700, SANS, 80, w - 100); g.fillText('NORMAS DEL LABORATORIO', w / 2, 135);
      const items = ['Use siempre el arnés de seguridad al caminar en la banda.', 'No pise las plataformas de fuerza durante la calibración.', 'Verifique el paro de emergencia antes de cada sesión.', 'Prohibido consumir alimentos o bebidas en el laboratorio.', 'Reporte cualquier incidente al docente encargado.'];
      g.textAlign = 'left'; let y = 320;
      items.forEach((s, i) => {
        g.fillStyle = '#1f3350'; g.beginPath(); g.arc(110, y - 18, 38, 0, TAU); g.fill();
        g.fillStyle = '#fff'; g.font = `700 44px ${SANS}`; g.textAlign = 'center'; g.fillText(String(i + 1), 110, y - 2); g.textAlign = 'left';
        g.fillStyle = '#2b3440'; g.font = `500 42px ${SANS}`;
        for (const line of wrapText(g, s, w - 260)) { g.fillText(line, 175, y); y += 56; }
        y += 60;
      });
      g.fillStyle = '#1f3350'; g.fillRect(0, h - 120, w, 120); g.fillStyle = '#fff'; g.font = `500 34px ${SANS}`; g.textAlign = 'center';
      g.fillText('Laboratorio de Biomecánica · Universidad del Atlántico', w / 2, h - 48);
    });
    onWall(box(0.6, 0.84, 0.004, new THREE.MeshStandardMaterial({ map: rules, roughness: 0.7 })), '+z', 3.65, 1.75);
    // calendar for the current month, today circled
    const cal = printTex(512, 724, (g, w, h) => {
      const now = new Date(), y0 = now.getFullYear(), m0 = now.getMonth();
      const MES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      const sky = g.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, '#f6a35c'); sky.addColorStop(0.6, '#f7d08a'); sky.addColorStop(1, '#4f86b8');
      g.fillStyle = sky; g.fillRect(24, 24, w - 48, 290); g.fillStyle = '#2f5f8f'; g.fillRect(24, 230, w - 48, 84); g.fillStyle = '#e8d3a2'; g.fillRect(24, 285, w - 48, 29);
      g.fillStyle = '#1f3350'; g.textAlign = 'center'; g.font = `700 40px ${SANS}`; g.fillText(`${MES[m0]} ${y0}`, w / 2, 372);
      const first = (new Date(y0, m0, 1).getDay() + 6) % 7, days = new Date(y0, m0 + 1, 0).getDate();
      g.font = `600 22px ${SANS}`; 'LMMJVSD'.split('').forEach((d, i) => { g.fillStyle = i === 6 ? '#c3282b' : '#6b7685'; g.fillText(d, 54 + i * 67, 414); });
      g.font = `500 26px ${SANS}`;
      for (let d = 1; d <= days; d++) {
        const k = first + d - 1, cx = 54 + (k % 7) * 67, cy = 458 + Math.floor(k / 7) * 48;
        g.fillStyle = k % 7 === 6 ? '#c3282b' : '#2b3440'; g.fillText(String(d), cx, cy);
        if (d === now.getDate()) { g.strokeStyle = '#c3282b'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy - 9, 22, 0, TAU); g.stroke(); }
      }
    });
    onWall(box(0.36, 0.51, 0.004, new THREE.MeshStandardMaterial({ map: cal, roughness: 0.7 })), '-x', 5.4, 1.6);
    // cork board with pinned notices
    const cork = printTex(1024, 768, (g, w, h) => {
      const R = rng(21);
      g.fillStyle = '#b98b5a'; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 26000, ['rgba(90,58,30,0.35)', 'rgba(230,200,150,0.3)', 'rgba(140,96,55,0.4)'], 1, 3);
      const fr = g.createLinearGradient(0, 0, 0, h); fr.addColorStop(0, '#d9dde1'); fr.addColorStop(1, '#9aa1a8');
      g.strokeStyle = fr; g.lineWidth = 28; g.strokeRect(14, 14, w - 28, h - 28);
      const sheets = [[90, 70, 260, 340, '#fbfbf8', 'Horario del laboratorio'], [400, 60, 240, 180, '#fde68a', ''], [690, 80, 250, 330, '#fbfbf8', 'Seminario de exoesqueletos'], [380, 300, 280, 360, '#e8f1fb', 'Protocolo de captura'], [90, 460, 240, 220, '#fbfbf8', ''], [720, 470, 210, 200, '#fdd5c0', '']];
      for (const [x, y, sw, shh, col, title] of sheets) {
        g.save(); g.translate(x + sw / 2, y + shh / 2); g.rotate((R() - 0.5) * 0.12);
        g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 10; g.shadowOffsetY = 4; g.fillStyle = col; g.fillRect(-sw / 2, -shh / 2, sw, shh); g.shadowColor = 'transparent';
        let ty = -shh / 2 + 34;
        if (title) { g.fillStyle = '#1f3350'; g.font = `700 18px ${SANS}`; for (const l of wrapText(g, title, sw - 30)) { g.fillText(l, -sw / 2 + 15, ty); ty += 22; } ty += 8; }
        g.fillStyle = 'rgba(70,80,92,0.55)'; for (; ty < shh / 2 - 20; ty += 15) g.fillRect(-sw / 2 + 15, ty, (sw - 30) * (0.5 + R() * 0.5), 5);
        g.restore();
        g.fillStyle = ['#c3282b', '#1f5fb3', '#2e7d32', '#f2c500'][Math.floor(R() * 4)]; g.beginPath(); g.arc(x + sw / 2, y + 12, 9, 0, TAU); g.fill();
      }
    });
    onWall(box(1.2, 0.9, 0.02, new THREE.MeshStandardMaterial({ map: cork, roughness: 0.9 })), '-x', -5.45, 1.6);
  }

  // ---- snake plants in three corners ---------------------------------------------------------------------------------
  {
    const leafTex = canvasTex(64, 256, (g, w, h) => {
      const R = rng(3); g.fillStyle = '#2d5427'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 7 + R() * 6) { g.fillStyle = `rgba(120,160,90,${0.25 + R() * 0.25})`; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 10 + y) * 2); g.lineTo(w, y + 3); g.lineTo(0, y + 3); g.fill(); }
      g.fillStyle = '#c8bf45'; g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h);
    });
    const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, roughness: 0.55, side: THREE.DoubleSide });
    const potMat = mat('pot', { color: 0xeeeeea, roughness: 0.4 }), soil = mat('soil', { color: 0x3a2a1e, roughness: 1 });
    const plant = (x, z, seed) => {
      const R = rng(seed);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.34, 24), potMat), x, 0.17, z);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.01, 24), soil), x, 0.33, z);
      for (let i = 0; i < 11; i++) {
        const hh = 0.45 + R() * 0.45, geo = new THREE.PlaneGeometry(0.07 + R() * 0.03, hh, 1, 8), p = geo.attributes.position;
        for (let k = 0; k < p.count; k++) {
          const v = Math.min(1, Math.max(0, (p.getY(k) + hh / 2) / hh));
          p.setX(k, p.getX(k) * (1 - 0.92 * v ** 2.2) * (0.6 + 0.6 * Math.sin(Math.PI * Math.min(1, v * 1.3))));
          p.setZ(k, 0.06 * v * v);
        }
        geo.translate(0, hh / 2, 0); geo.computeVertexNormals();
        add(new THREE.Mesh(geo, leafMat), x + (R() - 0.5) * 0.12, 0.33, z + (R() - 0.5) * 0.12).rotation.set((R() - 0.5) * 0.35, R() * TAU, (R() - 0.5) * 0.35);
      }
      blob(x, z, 0.6, 0.6);
    };
    plant(-7.45, -5.95, 11); plant(-7.45, 5.95, 12); plant(7.45, 5.95, 13);
  }

  // ---- live monitors ----------------------------------------------------------------------------------------------
  let telemetry = null, lastDraw = 0;
  const COL = { L: '#4fa3ff', R: '#ff6b57' };
  function panel(g, x, y, w, h, title, cols, phase, unit) {
    g.fillStyle = '#121a24'; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x, y + h * i / 4); g.lineTo(x + w, y + h * i / 4); g.stroke(); }
    for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(x + w * i / 10, y); g.lineTo(x + w * i / 10, y + h); g.stroke(); }
    g.fillStyle = '#9fb3c8'; g.font = '600 17px Segoe UI, Arial'; g.fillText(title, x + 8, y + 20);
    if (!telemetry) return;
    let lo = Infinity, hi = -Infinity;
    for (const r of telemetry) for (const c of cols) { lo = Math.min(lo, r[c[0]]); hi = Math.max(hi, r[c[0]]); }
    const pad = (hi - lo) * 0.15 + 1e-6; lo -= pad; hi += pad;
    const n = telemetry.length - 1, py = (v) => y + h - (v - lo) / (hi - lo) * h;
    cols.forEach(([c, side], k) => {
      g.strokeStyle = COL[side]; g.lineWidth = 2.4; g.beginPath();
      telemetry.forEach((r, i) => { const X = x + w * i / n, Y = py(r[c]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
      g.stroke();
      const v = telemetry[Math.min(n, Math.round(phase * n))][c];
      g.fillStyle = COL[side]; g.font = '600 16px Segoe UI, Arial';
      g.fillText(`${side} ${v.toFixed(1)}${unit}`, x + w - 190 + k * 95, y + 20);
      g.beginPath(); g.arc(x + w * phase, py(v), 4.5, 0, 7); g.fill();
    });
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + w * phase, y); g.lineTo(x + w * phase, y + h); g.stroke();
  }
  function drawScreens(phase, t) {
    const head = (g, w, label) => {
      g.fillStyle = '#0a0f15'; g.fillRect(0, 0, w, 432);
      g.fillStyle = '#1b2633'; g.fillRect(0, 0, w, 34);
      g.fillStyle = '#d6e2ee'; g.font = '600 17px Segoe UI, Arial'; g.fillText(`Exo4DOF · ${label}`, 12, 23);
      g.fillStyle = Math.floor(t * 1.5) % 2 ? '#ff3b3b' : '#7a1d1d'; g.beginPath(); g.arc(w - 74, 17, 6, 0, 7); g.fill();
      g.fillStyle = '#d6e2ee'; g.fillText('REC', w - 62, 23);
    };
    { const { c, tex } = screens[0], g = c.getContext('2d'); head(g, c.width, 'Cinemática sagital');
      panel(g, 10, 44, c.width - 20, 182, 'Cadera (°)', [[0, 'L'], [4, 'R']], phase, '°');
      panel(g, 10, 238, c.width - 20, 182, 'Rodilla (°)', [[1, 'L'], [5, 'R']], phase, '°'); tex.needsUpdate = true; }
    { const { c, tex } = screens[1], g = c.getContext('2d'); head(g, c.width, 'Tobillo y resorte');
      panel(g, 10, 44, c.width - 20, 182, 'Tobillo (°)', [[2, 'L'], [6, 'R']], phase, '°');
      panel(g, 10, 238, c.width - 20, 182, 'Resorte (mm)', [[3, 'L'], [7, 'R']], phase, ''); tex.needsUpdate = true; }
  }
  drawScreens(0, 0);
  function drawTV(phase) {
    const g = tvC.getContext('2d'), w = 1024, h = 576;
    g.fillStyle = '#0a1018'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b2633'; g.fillRect(0, 0, w, 56);
    g.fillStyle = '#e8eef4'; g.font = `600 28px ${SANS}`; g.fillText('Retroalimentación en tiempo real', 24, 38);
    g.fillStyle = '#9fb3c8'; g.font = `24px ${SANS}`; g.fillText('0,46 m/s', w - 140, 38);
    if (!telemetry) return;
    const n = telemetry.length - 1, r = telemetry[Math.min(n, Math.round(phase * n))];
    g.strokeStyle = '#2c3a4a'; g.lineWidth = 3; g.beginPath(); g.moveTo(80, 505); g.lineTo(580, 505); g.stroke();
    drawFigure(g, 330, 282, 260, [[r[4], r[5], r[6]], [r[0], r[1], r[2]]], ['#ff6b57', '#4fa3ff', '#d6e2ee'], 9);
    [['Cadera', 0, 4], ['Rodilla', 1, 5], ['Tobillo', 2, 6]].forEach(([name, a, b], i) => {
      const y = 130 + i * 118;
      g.fillStyle = '#9fb3c8'; g.font = `600 26px ${SANS}`; g.fillText(name, 640, y);
      g.font = `600 42px ${SANS}`; g.fillStyle = '#4fa3ff'; g.fillText(`I ${r[a].toFixed(0)}°`, 640, y + 52); g.fillStyle = '#ff6b57'; g.fillText(`D ${r[b].toFixed(0)}°`, 820, y + 52);
    });
    g.fillStyle = '#9fb3c8'; g.font = `20px ${SANS}`; g.fillText('Ciclo de marcha', 640, 492);
    g.fillStyle = '#1b2633'; g.fillRect(640, 504, 340, 16); g.fillStyle = '#e8692c'; g.fillRect(640, 504, 340 * phase, 16);
  }
  drawTV(0);

  // ---- merge static parts per material: a few dozen draw calls instead of several hundred ----------------------
  function mergeStatic(root) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), byMat = new Map(), victims = [];
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.dyn || Array.isArray(o.material)) return;
      if (!o.geometry.index || Object.keys(o.geometry.attributes).sort().join() !== 'normal,position,uv') return;
      const key = o.material.uuid + '|' + o.renderOrder;
      if (!byMat.has(key)) byMat.set(key, { mat: o.material, ro: o.renderOrder, geos: [], recv: false });
      const e = byMat.get(key);
      e.geos.push(o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
      e.recv = e.recv || o.receiveShadow; victims.push(o);
    });
    for (const o of victims) o.parent.remove(o);
    let n = 0;
    for (const e of byMat.values()) {
      const geo = mergeGeometries(e.geos, false); e.geos.forEach((q) => q.dispose());
      if (!geo) continue;
      const m = new THREE.Mesh(geo, e.mat); m.renderOrder = e.ro; m.receiveShadow = e.recv; root.add(m); n++;
    }
    return { meshes: victims.length, merged: n };
  }
  const mergeStats = mergeStatic(group);

  // ---- reflection map of this room (seen from 1.1 m above the treadmill) -----------------------------------------
  function captureEnv() {
    const tmp = new THREE.Scene(), parent = group.parent, vis = group.visible;
    tmp.add(group); group.visible = true; group.position.y = -1.1;
    tmp.add(new THREE.AmbientLight(0xffffff, 0.85));
    const sun = new THREE.DirectionalLight(0xffffff, 0.9); sun.position.set(0.4, 1, 0.3); tmp.add(sun);
    const led = ledMat.emissiveIntensity, win = windowMat.emissiveIntensity;
    ledMat.emissiveIntensity = 7; windowMat.emissiveIntensity = 2.6;
    const env = pmrem.fromScene(tmp, 0.03, 0.05, 30).texture;
    ledMat.emissiveIntensity = led; windowMat.emissiveIntensity = win;
    group.position.y = 0; group.visible = vis;
    if (parent) parent.add(group);
    return env;
  }

  return {
    group,
    captureEnv,
    mergeStats,
    setTelemetry(t) { telemetry = t && t.length > 2 ? t : null; drawScreens(0, 0); drawTV(0); tvTex.needsUpdate = true; },
    update(phase, t) {
      if (!group.visible) return;
      const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, mi = d.getMinutes() + s / 60;
      hands.s.rotation.x = s / 60 * TAU; hands.m.rotation.x = mi / 60 * TAU; hands.h.rotation.x = ((d.getHours() % 12) + mi / 60) / 12 * TAU;
      if (t - lastDraw < 0.1) return;
      lastDraw = t;
      drawScreens(phase, t);
      drawTV(phase); tvTex.needsUpdate = true;
    },
  };
}
