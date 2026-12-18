// Per-Part CAD Drawing & 3D Technical Inspector for Exo6DOF Rev J.
// Displays real FreeCAD TechDraw hidden-line SVG sheets alongside an interactive
// Three.js 3D STL viewer supporting Technical CAD Line (hidden-line occlusion + crease edges),
// Shaded CAD, and Wireframe modes. Zero external STL loader dependency.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const SUBSYSTEMS = {
  electrical_revj: 'Electronics & Schematic',
  dorsal_spine: 'Dorsal Module',
  dorsal_baseplate: 'Dorsal Module',
  dorsal_cover: 'Dorsal Module',
  dorsal_bulkheads: 'Dorsal Module',
  pelvic_crossbar: 'Pelvis & Hip Yaw',
  hip_yaw_tower: 'Pelvis & Hip Yaw',
  hip_yaw_fork: 'Pelvis & Hip Yaw',
  hip_cassette: 'Pelvis & Hip Yaw',
  thigh_inner: 'Lower Limb',
  thigh_outer: 'Lower Limb',
  shank_3d: 'Lower Limb',
  shoe_and_yoke: 'Lower Limb',
  actuator_x12: 'Actuators',
  actuator_x8: 'Actuators',
};

const ELECTRICAL_ENTRY = {
  id: 'electrical_revj',
  name: 'Diagrama eléctrico y CAN (Rev J)',
  description: 'Arquitectura 48 V 13S4P, fusible BF1 58 V, Mean Well RSD-60L-12 aguas arriba del contactor, 2× RobStride PB, 3 buses CAN aislados (L/R/S), paro activo GX16 y corte protegido BH-T.',
  material: '48 V DC · 3× CAN',
  mass_kg: 12.055,
  mass_source: 'computed',
  envelope_mm: { x: 65.0, y: 398.0, z: 479.0 },
  drawing: 'drawings/diagrama_electrico_revj.svg?v=2',
  drawing_scale: 'Schematic',
  stl: null,
  stl_triangles: 0,
  renders: [
    { label: 'Interior Rev J', src: 'drawings/modulo_interior.png' },
    { label: 'Mamparos 5052', src: 'drawings/modulo_bulkheads.png' },
  ],
};

function parseBinarySTL(buffer) {
  const dv = new DataView(buffer);
  const faces = dv.getUint32(80, true);
  const positions = new Float32Array(faces * 9);
  const normals = new Float32Array(faces * 9);
  let off = 84;
  for (let i = 0; i < faces; i++) {
    const nx = dv.getFloat32(off, true);
    const ny = dv.getFloat32(off + 4, true);
    const nz = dv.getFloat32(off + 8, true);
    off += 12;
    const base = i * 9;
    for (let v = 0; v < 3; v++) {
      const k = base + v * 3;
      positions[k] = dv.getFloat32(off, true);
      positions[k + 1] = dv.getFloat32(off + 4, true);
      positions[k + 2] = dv.getFloat32(off + 8, true);
      normals[k] = nx;
      normals[k + 1] = ny;
      normals[k + 2] = nz;
      off += 12;
    }
    off += 2; // attribute byte count
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

const STYLES = `
#cad-modal {
  position: fixed; inset: 0; z-index: 80;
  background: rgba(15, 23, 42, 0.56);
  display: none; align-items: center; justify-content: center;
  padding: 18px;
}
#cad-modal.open { display: flex; }
.cad-shell {
  width: min(1440px, 100%); height: min(92vh, 920px);
  background: #f8fafc; color: #0f172a;
  border: 1px solid rgba(15, 23, 42, 0.24);
  display: grid; grid-template-rows: 46px 1fr;
  font-family: "Segoe UI", Arial, sans-serif;
  overflow: hidden;
}
.cad-top {
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 14px; background: #ffffff;
  border-bottom: 1px solid rgba(15, 23, 42, 0.14);
}
.cad-top-left { display: flex; align-items: baseline; gap: 12px; }
.cad-top-title { font-size: 13px; font-weight: 600; color: #0f172a; }
.cad-top-sub { font-family: ui-monospace, Consolas, monospace; font-size: 11px; color: #526075; }
.cad-top-right { display: flex; align-items: center; gap: 6px; }
.cad-btn {
  appearance: none; border: 1px solid rgba(15, 23, 42, 0.18); background: #ffffff;
  color: #334155; font-size: 11.5px; font-weight: 500; height: 28px; padding: 0 10px;
  cursor: pointer; font-family: inherit;
}
.cad-btn:hover { background: #eef2f6; color: #0f172a; }
.cad-btn.active { background: #0f172a; color: #ffffff; border-color: #0f172a; }
.cad-close { font-family: ui-monospace, Consolas, monospace; font-size: 12px; }

.cad-body {
  display: grid; grid-template-columns: 248px 1fr; min-height: 0;
}
.cad-list {
  border-right: 1px solid rgba(15, 23, 42, 0.14);
  background: #ffffff; overflow-y: auto; padding: 8px 0;
}
.cad-grp {
  padding: 10px 14px 4px; font-family: ui-monospace, Consolas, monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b;
}
.cad-item {
  width: 100%; text-align: left; border: none; background: transparent;
  padding: 7px 14px; cursor: pointer; display: flex; flex-direction: column; gap: 2px;
  border-left: 2px solid transparent; color: #1e293b; font-family: inherit;
}
.cad-item:hover { background: #f1f5f9; }
.cad-item.active {
  background: #eff4fb; border-left-color: #00378B; color: #00378B;
}
.cad-item-name { font-size: 12px; font-weight: 600; }
.cad-item-meta { font-family: ui-monospace, Consolas, monospace; font-size: 10px; color: #64748b; }

.cad-main {
  display: grid; grid-template-rows: auto 1fr; min-height: 0; background: #f1f5f9;
}
.cad-info {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
  padding: 10px 14px; background: #ffffff; border-bottom: 1px solid rgba(15, 23, 42, 0.12);
}
.cad-desc { font-size: 12px; color: #334155; max-width: 640px; line-height: 1.4; }
.cad-specs {
  display: flex; flex-wrap: wrap; gap: 14px;
  font-family: ui-monospace, Consolas, monospace; font-size: 11px; color: #0f172a;
}
.cad-specs span b { color: #64748b; font-weight: 500; margin-right: 4px; }

.cad-split {
  display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 1px;
  background: rgba(15, 23, 42, 0.14); min-height: 0;
}
.cad-pane {
  background: #ffffff; display: grid; grid-template-rows: 34px 1fr; min-height: 0; position: relative;
}
.cad-pane-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 10px; background: #f8fafc;
  border-bottom: 1px solid rgba(15, 23, 42, 0.10);
  font-family: ui-monospace, Consolas, monospace; font-size: 10.5px; color: #475569;
}
.cad-pane-tools { display: flex; align-items: center; gap: 4px; }
.cad-mini-btn {
  border: 1px solid rgba(15, 23, 42, 0.16); background: #ffffff; color: #334155;
  font-family: ui-monospace, Consolas, monospace; font-size: 10px; height: 22px; padding: 0 7px;
  cursor: pointer; text-decoration: none; display: inline-flex; align-items: center;
}
.cad-mini-btn:hover { background: #e2e8f0; color: #0f172a; }
.cad-mini-btn.active { background: #0f172a; color: #ffffff; border-color: #0f172a; }

.cad-svg-wrap {
  overflow: auto; background: #e9eef4; display: flex; align-items: center; justify-content: center;
  padding: 10px; position: relative;
}
.cad-svg-wrap img {
  background: #ffffff; box-shadow: 0 1px 4px rgba(15, 23, 42, 0.12);
  max-width: 100%; max-height: 100%; object-fit: contain; transform-origin: center center;
  transition: transform 0.15s ease;
}
.cad-3d-wrap { position: relative; width: 100%; height: 100%; overflow: hidden; background: #f8fafc; }
.cad-3d-wrap canvas { display: block; width: 100%; height: 100%; }
.cad-3d-hint {
  position: absolute; bottom: 8px; left: 10px;
  font-family: ui-monospace, Consolas, monospace; font-size: 10px; color: #64748b;
  background: rgba(255,255,255,0.84); padding: 2px 6px; border: 1px solid rgba(15,23,42,0.1);
  pointer-events: none;
}

@media (max-width: 980px) {
  .cad-body { grid-template-columns: 1fr; grid-template-rows: 130px 1fr; }
  .cad-list { display: flex; overflow-x: auto; overflow-y: hidden; border-right: none; border-bottom: 1px solid rgba(15,23,42,0.14); padding: 4px; }
  .cad-grp { display: none; }
  .cad-item { width: auto; min-width: 145px; border-left: none; border-bottom: 2px solid transparent; }
  .cad-item.active { border-bottom-color: #00378B; }
  .cad-split { grid-template-columns: 1fr; grid-template-rows: 1fr 1fr; }
}
`;

export function createPartsExplorer() {
  const styleEl = document.createElement('style');
  styleEl.textContent = STYLES;
  document.head.appendChild(styleEl);

  const modal = document.createElement('div');
  modal.id = 'cad-modal';
  modal.innerHTML = `
    <div class="cad-shell" role="dialog" aria-label="Exo6DOF Rev J Part CAD Explorer">
      <div class="cad-top">
        <div class="cad-top-left">
          <span class="cad-top-title">Exo6DOF Rev J — Per-Part CAD Drawings &amp; 3D Inspector</span>
          <span class="cad-top-sub">Real FreeCAD TechDraw HLR SVGs + Binary STL Geometry</span>
        </div>
        <div class="cad-top-right">
          <button id="cad-close" class="cad-btn cad-close" title="Close (Esc)">Close ×</button>
        </div>
      </div>
      <div class="cad-body">
        <aside id="cad-list" class="cad-list"></aside>
        <section class="cad-main">
          <div class="cad-info">
            <div>
              <div id="cad-part-title" style="font-size:14px;font-weight:600;margin-bottom:2px;">Select a part</div>
              <div id="cad-part-desc" class="cad-desc"></div>
            </div>
            <div id="cad-part-specs" class="cad-specs"></div>
          </div>
          <div class="cad-split">
            <div class="cad-pane">
              <div class="cad-pane-head">
                <span id="cad-svg-lbl">2D CAD Drawing (Third-Angle HLR)</span>
                <div class="cad-pane-tools">
                  <button id="cad-zoom-out" class="cad-mini-btn">−</button>
                  <button id="cad-zoom-rst" class="cad-mini-btn">Fit</button>
                  <button id="cad-zoom-in" class="cad-mini-btn">+</button>
                  <a id="cad-svg-open" class="cad-mini-btn" href="#" target="_blank" rel="noopener">Open SVG ↗</a>
                </div>
              </div>
              <div class="cad-svg-wrap"><img id="cad-svg-img" alt="2D Engineering Drawing" /></div>
            </div>
            <div class="cad-pane">
              <div class="cad-pane-head">
                <span id="cad-right-lbl">Interactive 3D Part View</span>
                <div class="cad-pane-tools" id="cad-3d-tools">
                  <button class="cad-mini-btn cad-mode-btn active" data-mode="line">CAD Line</button>
                  <button class="cad-mini-btn cad-mode-btn" data-mode="shaded">Shaded</button>
                  <button class="cad-mini-btn cad-mode-btn" data-mode="wire">Wireframe</button>
                </div>
                <div class="cad-pane-tools" id="cad-img-tools" style="display:none;">
                  <button class="cad-mini-btn cad-ren-btn active" data-ridx="0">Interior Rev J</button>
                  <button class="cad-mini-btn cad-ren-btn" data-ridx="1">Mamparos 5052</button>
                </div>
              </div>
              <div id="cad-3d-wrap" class="cad-3d-wrap">
                <div class="cad-3d-hint">Drag: Orbit · Scroll: Zoom · Right-drag: Pan</div>
              </div>
              <div id="cad-img-wrap" class="cad-svg-wrap" style="display:none;">
                <img id="cad-render-img" alt="Rev J Dorsal Module Render" />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  let catalog = null;
  let currentPart = null;
  let viewMode = 'line'; // default to CAD Technical Line so users immediately see real CAD geometry
  let svgZoom = 1.0;
  let rafId = 0;

  // Dedicated lightweight Three.js context for the 3D part pane
  const wrap3d = modal.querySelector('#cad-3d-wrap');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  wrap3d.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf8fafc);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.002, 40);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.0));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(2.2, 3.4, 2.8);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdbeafe, 0.65);
  fill.position.set(-2.5, 1.5, -2.0);
  scene.add(fill);

  const partGroup = new THREE.Group();
  scene.add(partGroup);
  const stlCache = new Map();

  // Materials for the 3 modes
  const matLineOcclusion = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 1.5,
  });
  const matShadedMetal = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.48,
    roughness: 0.36,
  });
  const matShadedPolymer = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.05,
    roughness: 0.55,
  });
  const matEdgeDark = new THREE.LineBasicMaterial({ color: 0x0f172a });
  const matEdgeFaint = new THREE.LineBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.24,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
  });
  const matWire = new THREE.MeshBasicMaterial({ color: 0x0f172a, wireframe: true });

  let activeMesh = null;
  let activeEdges = null;
  let activeHiddenEdges = null;

  function applyPartMode() {
    if (!activeMesh) return;
    const isPolymer = currentPart && /PETG|EVA|PU/i.test(currentPart.material || '');
    if (viewMode === 'line') {
      scene.background.setHex(0xffffff);
      activeMesh.material = matLineOcclusion;
      activeMesh.visible = true;
      if (activeEdges) activeEdges.visible = true;
      if (activeHiddenEdges) activeHiddenEdges.visible = true;
    } else if (viewMode === 'shaded') {
      scene.background.setHex(0xf1f5f9);
      activeMesh.material = isPolymer ? matShadedPolymer : matShadedMetal;
      activeMesh.visible = true;
      if (activeEdges) activeEdges.visible = true;
      if (activeHiddenEdges) activeHiddenEdges.visible = false;
    } else {
      scene.background.setHex(0xffffff);
      activeMesh.material = matWire;
      activeMesh.visible = true;
      if (activeEdges) activeEdges.visible = false;
      if (activeHiddenEdges) activeHiddenEdges.visible = false;
    }
  }

  function resize3D() {
    const r = wrap3d.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    renderer.setSize(r.width, r.height, false);
  }

  function loop() {
    if (!modal.classList.contains('open')) { rafId = 0; return; }
    rafId = requestAnimationFrame(loop);
    controls.update();
    renderer.render(scene, camera);
  }

  async function loadPart(part) {
    currentPart = part;
    modal.querySelectorAll('.cad-item').forEach((el) => el.classList.toggle('active', el.dataset.id === part.id));
    modal.querySelector('#cad-part-title').textContent = part.name;
    modal.querySelector('#cad-part-desc').textContent = part.description;
    const env = part.envelope_mm;
    modal.querySelector('#cad-part-specs').innerHTML = part.stl
      ? `
      <span><b>MAT</b>${part.material}</span>
      <span><b>MASS</b>${part.mass_kg.toFixed(3)} kg${part.mass_source === 'catalog' ? ' (cat.)' : ''}</span>
      <span><b>ENV</b>${env.x.toFixed(1)} × ${env.y.toFixed(1)} × ${env.z.toFixed(1)} mm</span>
      <span><b>SCALE</b>${part.drawing_scale}</span>
      <span><b>TRIS</b>${part.stl_triangles.toLocaleString()}</span>`
      : `
      <span><b>BUS</b>${part.material}</span>
      <span><b>MODULE</b>${part.mass_kg.toFixed(2)} kg (incl. spine &amp; cables)</span>
      <span><b>ENV</b>${env.x.toFixed(0)} × ${env.y.toFixed(0)} × ${env.z.toFixed(0)} mm</span>`;
    modal.querySelector('#cad-svg-lbl').textContent = part.stl
      ? `2D CAD Drawing (${part.drawing_scale}, Third-Angle HLR, A3)`
      : 'Diagrama Eléctrico y Buses CAN — Exo6DOF Rev J (Vector SVG)';
    const svgImg = modal.querySelector('#cad-svg-img');
    const svgOpen = modal.querySelector('#cad-svg-open');
    svgZoom = 1.0;
    svgImg.style.transform = 'scale(1)';
    svgImg.src = `./${part.drawing}?v=2`;
    svgOpen.href = `./${part.drawing}`;

    const rightLbl = modal.querySelector('#cad-right-lbl');
    const tools3d = modal.querySelector('#cad-3d-tools');
    const toolsImg = modal.querySelector('#cad-img-tools');
    const imgWrap = modal.querySelector('#cad-img-wrap');
    const renderImg = modal.querySelector('#cad-render-img');

    // Clear previous 3D geometry objects (keep cached BufferGeometry)
    while (partGroup.children.length) partGroup.remove(partGroup.children[0]);
    activeMesh = activeEdges = activeHiddenEdges = null;

    if (!part.stl && part.renders) {
      rightLbl.textContent = 'Módulo Dorsal Rev J — Distribución Física (CAD)';
      tools3d.style.display = 'none';
      toolsImg.style.display = 'flex';
      wrap3d.style.display = 'none';
      imgWrap.style.display = 'flex';
      renderImg.src = `./${part.renders[0].src}?v=1`;
      modal.querySelectorAll('.cad-ren-btn').forEach((b) => b.classList.toggle('active', b.dataset.ridx === '0'));
      return;
    }
    rightLbl.textContent = 'Interactive 3D Part View';
    tools3d.style.display = 'flex';
    toolsImg.style.display = 'none';
    wrap3d.style.display = 'block';
    imgWrap.style.display = 'none';

    let cached = stlCache.get(part.id);
    if (!cached) {
      const resp = await fetch(`./${part.stl}`);
      if (!resp.ok) return;
      const buf = await resp.arrayBuffer();
      const geo = parseBinarySTL(buf);
      geo.scale(0.001, 0.001, 0.001); // mm -> meters
      geo.rotateX(-Math.PI / 2);      // Z-up -> Y-up
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const edgeGeo = new THREE.EdgesGeometry(geo, 22);
      cached = { geo, edgeGeo };
      stlCache.set(part.id, cached);
    }

    activeMesh = new THREE.Mesh(cached.geo, matLineOcclusion);
    activeEdges = new THREE.LineSegments(cached.edgeGeo, matEdgeDark);
    activeHiddenEdges = new THREE.LineSegments(cached.edgeGeo, matEdgeFaint);
    partGroup.add(activeMesh, activeEdges, activeHiddenEdges);
    applyPartMode();

    const rad = Math.max(0.04, cached.geo.boundingSphere.radius);
    controls.target.set(0, 0, 0);
    camera.position.set(rad * 1.95, rad * 1.35, rad * 2.05);
    controls.minDistance = rad * 0.55;
    controls.maxDistance = rad * 8.0;
    controls.update();
    resize3D();
  }

  async function ensureCatalog() {
    if (catalog) return catalog;
    const resp = await fetch('./parts_catalog.json?v=2');
    catalog = await resp.json();
    if (!catalog.parts.some((p) => p.id === 'electrical_revj')) {
      catalog.parts.unshift(ELECTRICAL_ENTRY);
    }
    const list = modal.querySelector('#cad-list');
    const groups = new Map();
    for (const p of catalog.parts) {
      const g = SUBSYSTEMS[p.id] || 'Other';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(p);
    }
    list.innerHTML = '';
    for (const [grpName, items] of groups.entries()) {
      const h = document.createElement('div');
      h.className = 'cad-grp';
      h.textContent = grpName;
      list.appendChild(h);
      for (const p of items) {
        const btn = document.createElement('button');
        btn.className = 'cad-item';
        btn.dataset.id = p.id;
        btn.innerHTML = `<span class="cad-item-name">${p.name}</span><span class="cad-item-meta">${p.material} · ${p.mass_kg.toFixed(2)} kg</span>`;
        btn.addEventListener('click', () => loadPart(p));
        list.appendChild(btn);
      }
    }
    return catalog;
  }

  modal.querySelectorAll('.cad-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewMode = btn.dataset.mode;
      modal.querySelectorAll('.cad-mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      applyPartMode();
    });
  });

  modal.querySelectorAll('.cad-ren-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!currentPart || !currentPart.renders) return;
      const idx = Number(btn.dataset.ridx) || 0;
      const r = currentPart.renders[idx];
      if (r) modal.querySelector('#cad-render-img').src = `./${r.src}?v=1`;
      modal.querySelectorAll('.cad-ren-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  const svgImg = modal.querySelector('#cad-svg-img');
  modal.querySelector('#cad-zoom-in').addEventListener('click', () => {
    svgZoom = Math.min(3.0, svgZoom + 0.3);
    svgImg.style.transform = `scale(${svgZoom})`;
  });
  modal.querySelector('#cad-zoom-out').addEventListener('click', () => {
    svgZoom = Math.max(0.7, svgZoom - 0.3);
    svgImg.style.transform = `scale(${svgZoom})`;
  });
  modal.querySelector('#cad-zoom-rst').addEventListener('click', () => {
    svgZoom = 1.0;
    svgImg.style.transform = 'scale(1)';
  });

  function close() {
    modal.classList.remove('open');
  }
  modal.querySelector('#cad-close').addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  window.addEventListener('resize', () => { if (modal.classList.contains('open')) resize3D(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) { e.stopPropagation(); close(); }
  }, true);

  return {
    async open(partId) {
      const cat = await ensureCatalog();
      modal.classList.add('open');
      resize3D();
      const target = (partId && cat.parts.find((p) => p.id === partId)) || currentPart || cat.parts[0];
      await loadPart(target);
      if (!rafId) loop();
    },
    close,
    isOpen: () => modal.classList.contains('open'),
  };
}
