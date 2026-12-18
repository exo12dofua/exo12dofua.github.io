// Surface realism for the Exo4DOF web viewer.
// Adds procedural micro-detail (fabric weaves and knits, skin pores, anodised and machined metal grain,
// foam pores, rubber stipple), SolidWorks-style brushed / turned / anodised aluminium with anisotropic highlights,
// cloth sheen and skin shading, plus a soft contact shadow under the walker.
// Everything is generated in the browser: no image downloads. Materials are cloned, so setEnabled(false) shows the
// GLB's own materials again. Detail sticks to each part: object-space triplanar for the CAD parts (they have no UVs),
// UVs for the skin, polo and chinos. Heights are in metres, so the bump strength does not change with zoom.
import * as THREE from 'three';

const N = 512;   // texture size, tileable

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Periodic value noise with cx x cy lattice cells across the tile (any integers tile seamlessly)
function valueNoise(r, cx, cy) {
  const g = new Float32Array(cx * cy);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const fy = y * cy / N, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
    const r0 = (y0 % cy) * cx, r1 = ((y0 + 1) % cy) * cx;
    for (let x = 0; x < N; x++) {
      const fx = x * cx / N, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
      const c0 = x0 % cx, c1 = (x0 + 1) % cx;
      const a = g[r0 + c0] + (g[r0 + c1] - g[r0 + c0]) * sx;
      const b = g[r1 + c0] + (g[r1 + c1] - g[r1 + c0]) * sx;
      out[y * N + x] = a + (b - a) * sy;
    }
  }
  return out;
}

function fbm(r, octaves, gain = 0.55) {        // octaves: [[cx, cy], ...] coarse to fine
  const out = new Float32Array(N * N);
  let amp = 1;
  for (const [cx, cy] of octaves) {
    const n = valueNoise(r, cx, cy);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    amp *= gain;
  }
  return normalise(out);
}

function normalise(a) {
  let lo = Infinity, hi = -Infinity;
  for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = 1 / Math.max(1e-6, hi - lo);
  for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k;
  return a;
}

// Periodic Worley pores: 1 on the surface, dipping into round pits
function pores(r, cells, pitFrac = 0.34) {
  const px = new Float32Array(cells * cells), py = new Float32Array(cells * cells), rad = new Float32Array(cells * cells);
  for (let i = 0; i < px.length; i++) { px[i] = r(); py[i] = r(); rad[i] = pitFrac * (0.6 + 0.8 * r()); }
  const out = new Float32Array(N * N), cs = N / cells;
  for (let y = 0; y < N; y++) {
    const gy = Math.floor(y / cs);
    for (let x = 0; x < N; x++) {
      const gx = Math.floor(x / cs);
      let h = 1;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const cxi = gx + dx, cyi = gy + dy;
        const k = ((cyi + cells) % cells) * cells + ((cxi + cells) % cells);
        const fx = (cxi + px[k]) * cs, fy = (cyi + py[k]) * cs;
        const d = Math.hypot(x - fx, y - fy) / cs / rad[k];
        if (d < 1) h = Math.min(h, d * d * (3 - 2 * d));
      }
      out[y * N + x] = h;
    }
  }
  return out;
}

// Woven and knitted height fields; counts = threads (or stitches) per tile so the pattern tiles
function weave(x, y, cells, kind) {
  const u = x * cells / N, v = y * cells / N, cu = Math.floor(u), cv = Math.floor(v), fu = u - cu, fv = v - cv;
  let warpTop;
  if (kind === 'twill') warpTop = (((cu - cv) % 3) + 3) % 3 < 2;          // 2/1 twill: diagonal ribs
  else if (kind === 'basket') warpTop = (((cu >> 1) + (cv >> 1)) & 1) === 0;
  else warpTop = ((cu + cv) & 1) === 0;
  const warp = Math.sin(Math.PI * fu) * (warpTop ? 0.62 + 0.38 * Math.sin(Math.PI * fv) : 0.42);
  const weft = Math.sin(Math.PI * fv) * (warpTop ? 0.42 : 0.62 + 0.38 * Math.sin(Math.PI * fu));
  return Math.max(warp, weft);
}
function knit(x, y, cols, rows) {
  const u = x * cols / N, v = y * rows / N, fu = u - Math.floor(u);
  const s = v + 0.9 * Math.abs(fu - 0.5);                                   // V-shaped stitch legs
  return Math.pow(Math.abs(Math.sin(Math.PI * s)), 0.7) * (0.72 + 0.28 * Math.cos(2 * Math.PI * (fu - 0.5)));
}

function packTexture(channels, renderer) {
  const data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) for (let c = 0; c < 4; c++) data[i * 4 + c] = Math.round(255 * Math.min(1, Math.max(0, channels[c][i])));
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

// A: R fine grain (bead blast / sintered / stipple), G large-scale mottle, B pores, A brushed streaks along U
// B: R plain weave, G 2/1 twill, B knit / pique, A 2x2 basket (ballistic nylon)
function makeDetailTextures(renderer) {
  const r = rng(4242);
  const grain = fbm(r, [[16, 16], [32, 32], [64, 64], [128, 128], [256, 256]], 0.62);
  const mottle = fbm(r, [[2, 2], [4, 4], [8, 8], [16, 16]], 0.55);
  const pore = pores(r, 48);
  const brushed = fbm(r, [[2, 96], [3, 192], [5, 384]], 0.7);
  const fib = fbm(r, [[128, 128], [256, 256]], 0.6);
  const plain = new Float32Array(N * N), twill = new Float32Array(N * N), kn = new Float32Array(N * N), basket = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, f = 0.1 * (fib[i] - 0.5);
    plain[i] = weave(x, y, 32, 'plain') + f;
    twill[i] = weave(x, y, 48, 'twill') + f;
    kn[i] = knit(x, y, 32, 40) + f;
    basket[i] = weave(x, y, 32, 'basket') + f;
  }
  return {
    A: packTexture([grain, mottle, pore, brushed], renderer),
    B: packTexture([normalise(plain), normalise(twill), normalise(kn), normalise(basket)], renderer),
  };
}

// tile = metres per texture repeat; mottle = metres per mottle repeat; bump = height amplitude in metres
// ha / hb = height weights over the channels of texture A / B; rough, albedo = +/- fraction from the mottle;
// cavity = darkening of the low parts of the height (thread gaps, pores); phys = MeshPhysicalMaterial extras
// roughness: real finish instead of the GLB's near-chrome values
// SolidWorks-style aluminium (PhotoView/Visualize appearances): pure metal (metal: 1); anodised parts get a thin clear
// oxide coat (clearcoat) over a brushed metal; machined hubs are lathe-turned (concentric) and bright. brush.aniso
// stretches the highlight along the cut (MeshPhysicalMaterial anisotropy); brush.mix blends the fine grain into
// streaks that follow the cut. The cut direction is set per vertex by addBrushTangents(): around the joint axis on
// hubs and barrels, along the link on spars. color overrides the GLB colour (linear).
const ANODISED = { tile: 0.04, ha: [1, 0, 0, 0], bump: 5e-6, rough: 0.08, roughH: 0.12, albedo: 0.025, mottle: 0.35, metal: 1 };
const PRESETS = [
  ['Al_7075_SlateAnodized', { ...ANODISED, roughness: 0.30, brush: { aniso: 0.45, mix: 0.75 }, phys: { clearcoat: 0.35, clearcoatRoughness: 0.12 } }],
  ['Al_7075_DarkAnodized', { ...ANODISED, roughness: 0.32, brush: { aniso: 0.4, mix: 0.75 }, phys: { clearcoat: 0.35, clearcoatRoughness: 0.12 } }],
  ['Al_7075_MidSilver', { ...ANODISED, color: [0.55, 0.57, 0.60], roughness: 0.30, brush: { aniso: 0.35, mix: 0.6 } }],
  ['Al_Machined_Bright', { tile: 0.03, ha: [1, 0, 0, 0], bump: 3e-6, rough: 0.06, roughH: 0.2, albedo: 0.02, mottle: 0.3, metal: 1,
    color: [0.86, 0.87, 0.88], roughness: 0.17, brush: { aniso: 0.8, mix: 0.95 } }],
  ['Motor_BlackAnodized', { tile: 0.04, ha: [1, 0, 0, 0], bump: 6e-6, rough: 0.12, roughH: 0.1, albedo: 0.05, mottle: 0.25, metal: 1, roughness: 0.36,
    brush: { aniso: 0.35, mix: 0.6 }, phys: { clearcoat: 0.3, clearcoatRoughness: 0.15 } }],
  ['Steel_Hardware', { tile: 0.03, ha: [1, 0, 0, 0], bump: 6e-6, rough: 0.2, albedo: 0.03, mottle: 0.15, roughness: 0.28 }],
  ['Spring_AnodizedBlue', { tile: 0.03, ha: [1, 0, 0, 0], bump: 6e-6, rough: 0.15, albedo: 0.04, mottle: 0.2, roughness: 0.35 }],
  ['Decal_FlatWhite', { tile: 0.05, ha: [1, 0, 0, 0], bump: 6e-6, rough: 0.12, albedo: 0.02, mottle: 0.3 }],
  ['Battery_Pack_SlateBlue', { tile: 0.03, ha: [1, 0, 0, 0], bump: 20e-6, rough: 0.12, albedo: 0.04, mottle: 0.3 }],
  ['PETG_MatteCharcoal', { tile: 0.02, ha: [1, 0, 0, 0], bump: 35e-6, rough: 0.08, albedo: 0.04, cavity: 0.18, mottle: 0.2 }],
  ['Rubber_EPDM_Black', { tile: 0.025, ha: [1, 0, 0, 0], bump: 50e-6, rough: 0.1, albedo: 0.04, cavity: 0.2, mottle: 0.2 }],
  ['EVA_Cushion_Slate', { tile: 0.04, ha: [0.25, 0, 0.75, 0], bump: 120e-6, rough: 0.08, albedo: 0.04, cavity: 0.3, mottle: 0.25 }],
  ['PU_Bumper_Amber', { tile: 0.03, ha: [1, 0, 0, 0], bump: 10e-6, rough: 0.1, albedo: 0.03, mottle: 0.2 }],
  ['Harness_Buckle', { tile: 0.03, ha: [1, 0, 0, 0], bump: 6e-6, rough: 0.1, albedo: 0.02, mottle: 0.2 }],
  ['Harness_NylonWebbing', { tile: 0.026, ha: [0.1, 0, 0, 0], hb: [1, 0, 0, 0], bump: 110e-6, rough: 0.06, albedo: 0.05, cavity: 0.4, mottle: 0.2, phys: { sheen: 0.5, sheenRoughness: 0.6 } }],
  ['Harness_BallisticPad', { tile: 0.03, ha: [0.1, 0, 0, 0], hb: [0, 0, 0, 1], bump: 100e-6, rough: 0.06, albedo: 0.05, cavity: 0.35, mottle: 0.25, phys: { sheen: 0.45, sheenRoughness: 0.55 } }],
  ['Wearer_Sneaker_Upper', { tile: 0.045, ha: [0.1, 0, 0, 0], hb: [0, 0, 1, 0], bump: 140e-6, rough: 0.05, albedo: 0.05, cavity: 0.4, mottle: 0.2, phys: { sheen: 0.4, sheenRoughness: 0.7 } }],
  ['Wearer_Sneaker_Collar', { tile: 0.03, ha: [0.1, 0, 0, 0], hb: [1, 0, 0, 0], bump: 90e-6, rough: 0.05, albedo: 0.04, cavity: 0.35, mottle: 0.2, phys: { sheen: 0.4, sheenRoughness: 0.7 } }],
  ['Wearer_Sneaker_Laces', { tile: 0.02, ha: [0.1, 0, 0, 0], hb: [1, 0, 0, 0], bump: 60e-6, rough: 0.05, albedo: 0.03, cavity: 0.3, mottle: 0.2, phys: { sheen: 0.3, sheenRoughness: 0.7 } }],
  ['Wearer_Sneaker_Midsole', { tile: 0.03, ha: [1, 0, 0, 0], bump: 25e-6, rough: 0.08, albedo: 0.03, cavity: 0.1, mottle: 0.2 }],
  ['Wearer_Sock_', { tile: 0.035, ha: [0.1, 0, 0, 0], hb: [0, 0, 1, 0], bump: 100e-6, rough: 0.05, albedo: 0.04, cavity: 0.35, mottle: 0.2, phys: { sheen: 0.4, sheenRoughness: 0.8 } }],
  // tint: white cotton reflects ~80 %, a pure-white albedo looks blown out and hides the folds
  ['Wearer_UA_PoloMat', { uv: true, tint: 0.8, tile: 0.04, ha: [0.08, 0, 0, 0], hb: [0, 0, 1, 0], bump: 70e-6, rough: 0.05, albedo: 0.03, cavity: 0.22, mottle: 0.3, phys: { sheen: 0.25, sheenRoughness: 0.8 } }],
  ['Wearer_Chinos_', { uv: true, tile: 0.03, ha: [0.08, 0, 0, 0], hb: [0, 1, 0, 0], bump: 60e-6, rough: 0.05, albedo: 0.04, cavity: 0.22, mottle: 0.3, phys: { sheen: 0.35, sheenRoughness: 0.8 } }],
  ['Wearer_SkinNeutral', { uv: true, tile: 0.03, ha: [0.35, 0, 0.65, 0], bump: 35e-6, rough: 0.2, albedo: 0.035, cavity: 0.06, mottle: 0.2,
    phys: { sheen: 0.25, sheenRoughness: 0.45, sheenTint: [1.0, 0.84, 0.76], ior: 1.4, specularIntensity: 0.75 } }],
  ['Wearer_HumanMesh.high-poly', { noDetail: true, phys: { clearcoat: 1.0, clearcoatRoughness: 0.04 } }],     // eyes: wet cornea
  ['Wearer_BrowBrown', { noDetail: true, phys: { sheen: 0.6, sheenRoughness: 0.5 } }],
  ['Wearer_HumanMesh.short02', { noDetail: true, phys: { sheen: 0.5, sheenRoughness: 0.55 } }],
];

const FRAG_DECL = /* glsl */`
uniform sampler2D uDetA;
uniform sampler2D uDetB;
uniform float uDetScale, uDetMottleScale, uDetBump, uDetRough, uDetRoughH, uDetAlbedo, uDetCavity, uDetBrushMix;
uniform vec4 uDetHA, uDetHB;
#ifdef DETAIL_UV
varying vec2 vDetUv;
#else
varying vec3 vDetPos;
varying vec3 vDetNrm;
#endif
#if defined(DETAIL_BRUSH) && defined(USE_TANGENT)
varying vec3 vDetTan;
varying vec3 vDetCen;
#endif
float gDetH;
float gDetM;
void detailEval() {
#ifdef DETAIL_UV
  vec2 c = vDetUv * uDetScale;
  gDetH = dot(texture2D(uDetA, c), uDetHA);
  #ifdef DETAIL_B
  gDetH += dot(texture2D(uDetB, c), uDetHB);
  #endif
  gDetM = texture2D(uDetA, vDetUv * uDetMottleScale).g;
#else
  vec3 w = pow(abs(normalize(vDetNrm)), vec3(4.0));
  w /= (w.x + w.y + w.z);
  vec3 p = vDetPos * uDetScale;
  gDetH = dot(texture2D(uDetA, p.zy) * w.x + texture2D(uDetA, p.xz) * w.y + texture2D(uDetA, p.xy) * w.z, uDetHA);
  #ifdef DETAIL_B
  gDetH += dot(texture2D(uDetB, p.zy) * w.x + texture2D(uDetB, p.xz) * w.y + texture2D(uDetB, p.xy) * w.z, uDetHB);
  #endif
  #if defined(DETAIL_BRUSH) && defined(USE_TANGENT)
  // streaks along the cut: coordinates along / across the brush direction, measured from the hub centre on turned faces
  vec3 bT = normalize(vDetTan), bN = normalize(vDetNrm), bB = normalize(cross(bN, bT));
  vec3 rel = vDetPos - vDetCen;
  vec2 bc = vec2(dot(rel, bT), dot(rel, bB)) * uDetScale;
  gDetH = mix(gDetH, texture2D(uDetA, bc).a, uDetBrushMix);
  #endif
  vec3 q = vDetPos * uDetMottleScale;
  gDetM = texture2D(uDetA, q.zy).g * w.x + texture2D(uDetA, q.xz).g * w.y + texture2D(uDetA, q.xy).g * w.z;
#endif
}
// Screen-space bump with unnormalised derivatives: the height is in metres, so the slope is physical at any zoom
vec3 detPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir) {
  vec3 sx = dFdx(surf_pos), sy = dFdy(surf_pos);
  vec3 R1 = cross(sy, surf_norm), R2 = cross(surf_norm, sx);
  float det = dot(sx, R1) * faceDir;
  vec3 grad = sign(det) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(det) * surf_norm - grad);
}
`;

function addDetail(mat, cfg, tex, scale, mottleScale) {
  const useB = !!cfg.hb, brush = !!cfg.brush && !cfg.uv;
  mat.defines = { ...(mat.defines || {}), ...(cfg.uv ? { DETAIL_UV: '' } : {}), ...(useB ? { DETAIL_B: '' } : {}), ...(brush ? { DETAIL_BRUSH: '' } : {}) };
  const u = {
    uDetA: { value: tex.A }, uDetB: { value: tex.B },
    uDetScale: { value: scale }, uDetMottleScale: { value: mottleScale },
    uDetBump: { value: cfg.bump || 0 }, uDetRough: { value: cfg.rough || 0 }, uDetRoughH: { value: cfg.roughH || 0 },
    uDetBrushMix: { value: brush ? cfg.brush.mix : 0 },
    uDetAlbedo: { value: cfg.albedo || 0 }, uDetCavity: { value: cfg.cavity || 0 },
    uDetHA: { value: new THREE.Vector4(...(cfg.ha || [0, 0, 0, 0])) },
    uDetHB: { value: new THREE.Vector4(...(cfg.hb || [0, 0, 0, 0])) },
  };
  mat.userData.detailUniforms = u;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
#ifdef DETAIL_UV
varying vec2 vDetUv;
#else
varying vec3 vDetPos;
varying vec3 vDetNrm;
#endif
#if defined(DETAIL_BRUSH) && defined(USE_TANGENT)
attribute vec3 brushC;
varying vec3 vDetTan;
varying vec3 vDetCen;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef DETAIL_UV
vDetUv = uv;
#else
vDetPos = position;
vDetNrm = normal;
#endif
#if defined(DETAIL_BRUSH) && defined(USE_TANGENT)
vDetTan = tangent.xyz;
vDetCen = brushC;
#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_DECL}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
detailEval();
diffuseColor.rgb *= clamp(1.0 + uDetAlbedo * (2.0 * gDetM - 1.0), 0.0, 2.0)
                   * (1.0 - uDetCavity * (1.0 - gDetH)) / (1.0 - 0.5 * uDetCavity);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor * (1.0 + uDetRough * (2.0 * gDetM - 1.0)) * (1.0 + uDetRoughH * (2.0 * gDetH - 1.0)), 0.03, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = detPerturb(-vViewPosition, normal, vec2(dFdx(gDetH), dFdy(gDetH)) * uDetBump, faceDirection);`);
  };
  mat.customProgramCacheKey = () => `exo-detail-${cfg.uv ? 'uv' : 'tri'}-${useB ? 'b' : 'a'}-${brush ? 'br' : 'nb'}`;
}

// Brush (cut) direction per vertex for the CAD aluminium, stored as the geometry's tangent (three.js then aligns the
// anisotropic highlight with it) plus brushC, the hub centre the turned faces were cut around. The exo rig flexes about
// the world Z axis through each RIG_* origin (hip, knee, ankle), so: faces around the axis (barrels, ring ODs, spar
// edges) are cut around it; faces across the axis are turned concentric within HUB_R of their nearest joint, and
// brushed along the link (joint to next joint) elsewhere.
const HUB_R = 0.085;
function rigOf(o) { let p = o.parent; while (p && !/^RIG_/.test(p.name)) p = p.parent; return p; }
function addBrushTangents(mesh, axisWorld) {
  const geo = mesh.geometry;
  if (geo.attributes.tangent || !geo.attributes.normal || geo.userData.brushDone) return;
  const rig = rigOf(mesh), pivots = [], along = new THREE.Vector3(0, 1, 0);
  if (rig) {
    pivots.push(rig.getWorldPosition(new THREE.Vector3()));
    const kids = [];
    rig.traverse((c) => { if (c !== rig && /^RIG_/.test(c.name) && rigOf(c) === rig) kids.push(c); });
    for (const k of kids) pivots.push(k.getWorldPosition(new THREE.Vector3()));
    const next = kids.find((k) => /^RIG_(Thigh|Shank|Shoe)_/.test(k.name));
    if (next) along.copy(next.getWorldPosition(new THREE.Vector3()).sub(pivots[0]).normalize());
    else if (/Shoe/.test(rig.name)) along.set(1, 0, 0);
  }
  const Z = axisWorld, M = mesh.matrixWorld;
  const Nm = new THREE.Matrix3().getNormalMatrix(M), inv = new THREE.Matrix3().setFromMatrix4(M).invert();
  const invM = new THREE.Matrix4().copy(M).invert();
  const pos = geo.attributes.position, nrm = geo.attributes.normal, n = pos.count;
  const tan = new Float32Array(n * 4), cen = new Float32Array(n * 3);
  const p = new THREE.Vector3(), nn = new THREE.Vector3(), t = new THREE.Vector3(), r = new THREE.Vector3(), cl = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(M);
    nn.fromBufferAttribute(nrm, i).applyMatrix3(Nm).normalize();
    let hub = null;
    if (Math.abs(nn.dot(Z)) < 0.7) t.crossVectors(Z, nn);
    else {
      let bd = Infinity;
      for (const c of pivots) { r.subVectors(p, c); r.addScaledVector(Z, -r.dot(Z)); const d = r.length(); if (d < bd) { bd = d; hub = c; } }
      if (hub && bd < HUB_R && bd > 1e-4) { r.subVectors(p, hub); r.addScaledVector(Z, -r.dot(Z)); t.crossVectors(Z, r); }
      else { hub = null; t.copy(along).addScaledVector(nn, -along.dot(nn)); }
    }
    if (t.lengthSq() < 1e-12) t.set(1, 0, 0).addScaledVector(nn, -nn.x);
    t.applyMatrix3(inv).normalize();
    tan[4 * i] = t.x; tan[4 * i + 1] = t.y; tan[4 * i + 2] = t.z; tan[4 * i + 3] = 1;
    if (hub) { cl.copy(hub).addScaledVector(Z, p.clone().sub(hub).dot(Z)).applyMatrix4(invM); cen[3 * i] = cl.x; cen[3 * i + 1] = cl.y; cen[3 * i + 2] = cl.z; }
  }
  geo.setAttribute('tangent', new THREE.BufferAttribute(tan, 4));
  geo.setAttribute('brushC', new THREE.BufferAttribute(cen, 3));
  geo.userData.brushDone = true;
}

function toPhysical(src, phys) {
  const p = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(p, src);
  p.defines = { STANDARD: '', PHYSICAL: '' };
  if (phys.sheen) {
    const base = phys.sheenTint ? new THREE.Color(...phys.sheenTint) : (src.map ? new THREE.Color(1, 1, 1) : src.color.clone().lerp(new THREE.Color(1, 1, 1), 0.35));
    p.sheen = 1.0;
    p.sheenColor = base.multiplyScalar(phys.sheen);
    p.sheenRoughness = phys.sheenRoughness ?? 0.6;
  }
  if (phys.clearcoat) { p.clearcoat = phys.clearcoat; p.clearcoatRoughness = phys.clearcoatRoughness ?? 0.05; }
  if (phys.ior) p.ior = phys.ior;
  if (phys.specularIntensity !== undefined) p.specularIntensity = phys.specularIntensity;
  return p;
}

function metresPerUv(geo, unit) {
  const pos = geo.attributes.position, uv = geo.attributes.uv, idx = geo.index;
  const tris = idx ? idx.count / 3 : pos.count / 3, step = Math.max(1, Math.floor(tris / 3000));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ratios = [];
  for (let t = 0; t < tris; t += step) {
    const i0 = idx ? idx.getX(3 * t) : 3 * t, i1 = idx ? idx.getX(3 * t + 1) : 3 * t + 1, i2 = idx ? idx.getX(3 * t + 2) : 3 * t + 2;
    a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1).sub(a); c.fromBufferAttribute(pos, i2).sub(a);
    const area3 = b.cross(c).length() / 2;
    const u0 = uv.getX(i0), v0 = uv.getY(i0);
    const areaUv = Math.abs((uv.getX(i1) - u0) * (uv.getY(i2) - v0) - (uv.getX(i2) - u0) * (uv.getY(i1) - v0)) / 2;
    if (areaUv > 1e-12 && area3 > 0) ratios.push(Math.sqrt(area3 / areaUv));
  }
  ratios.sort((p, q) => p - q);
  return (ratios.length ? ratios[Math.floor(ratios.length / 2)] : 1) * unit;
}

export function applyRealism(model, renderer) {
  const tex = makeDetailTextures(renderer);
  const made = new Map();       // original material uuid -> detailed clone
  const swaps = [];             // [mesh, original, detailed]
  const counts = {};
  model.updateMatrixWorld(true);
  const axis = new THREE.Vector3(0, 0, 1).transformDirection(model.matrixWorld);
  model.traverse((obj) => {
    if (!obj.isMesh || Array.isArray(obj.material)) return;
    const orig = obj.material;
    const hit = PRESETS.find(([k]) => orig.name && orig.name.includes(k));
    if (!hit) return;
    const cfg = hit[1];
    if (cfg.uv && !obj.geometry.attributes.uv) return;
    if (cfg.brush && !obj.isSkinnedMesh) addBrushTangents(obj, axis);
    let m = made.get(orig.uuid);
    if (!m) {
      m = (cfg.phys || cfg.brush) ? toPhysical(orig, cfg.phys || {}) : orig.clone();
      m.name = orig.name;
      if (cfg.tint) m.color.multiplyScalar(cfg.tint);
      if (cfg.color) m.color.setRGB(...cfg.color);
      if (cfg.metal !== undefined) m.metalness = cfg.metal;
      if (cfg.brush) { m.anisotropy = cfg.brush.aniso; m.anisotropyRotation = 0; }
      if (cfg.roughness !== undefined) m.roughness = cfg.roughness;
      if (!cfg.noDetail) {
        const unit = obj.matrixWorld.getMaxScaleOnAxis();
        const mpu = cfg.uv ? metresPerUv(obj.geometry, unit) : unit;   // metres per UV unit, or per object unit
        addDetail(m, cfg, tex, mpu / cfg.tile, mpu / cfg.mottle);
      }
      made.set(orig.uuid, m);
    }
    counts[hit[0]] = counts[hit[0]] || 0;
    counts[hit[0]]++;
    swaps.push([obj, orig, m]);
    obj.material = m;
  });
  return {
    counts,
    setEnabled(on) { for (const [o, a, b] of swaps) o.material = on ? b : a; },
  };
}

// Soft contact shadow: the walker's depth seen from the floor, blurred, laid on the floor (the treadmill keeps the
// model in place). Only objects on layer 1 (the model) are drawn into it.
export function createContactShadow(renderer, scene, model, opts = {}) {
  const W = opts.size ?? 2.6, CAM_H = opts.height ?? 0.5, RES = 512;
  model.traverse((o) => o.layers.enable(1));
  const mk = () => { const t = new THREE.WebGLRenderTarget(RES, RES); t.texture.generateMipmaps = false; return t; };
  const rtA = mk(), rtB = mk();
  const group = new THREE.Group();
  group.position.y = 0.0015;
  scene.add(group);
  const geo = new THREE.PlaneGeometry(W, W).rotateX(Math.PI / 2);
  const planeMat = new THREE.MeshBasicMaterial({ map: rtA.texture, transparent: true, opacity: 0.55, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  const plane = new THREE.Mesh(geo, planeMat);
  plane.renderOrder = 1;
  plane.scale.y = -1;
  group.add(plane);
  const cam = new THREE.OrthographicCamera(-W / 2, W / 2, W / 2, -W / 2, 0, CAM_H);
  cam.rotation.x = Math.PI / 2;
  cam.layers.set(1);
  group.add(cam);

  const depthMat = new THREE.MeshDepthMaterial();
  depthMat.userData.darkness = { value: opts.darkness ?? 1.4 };
  depthMat.onBeforeCompile = (shader) => {
    shader.uniforms.darkness = depthMat.userData.darkness;
    shader.fragmentShader = `uniform float darkness;\n${shader.fragmentShader.replace(
      'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
      'gl_FragColor = vec4( vec3( 0.0 ), clamp( ( 1.0 - fragCoordZ ) * darkness, 0.0, 1.0 ) );')}`;
  };

  const blurMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 dir; varying vec2 vUv;
      void main() {
        vec4 s = texture2D(tDiffuse, vUv) * 0.2270270270;
        s += (texture2D(tDiffuse, vUv + dir * 1.3846153846) + texture2D(tDiffuse, vUv - dir * 1.3846153846)) * 0.3162162162;
        s += (texture2D(tDiffuse, vUv + dir * 3.2307692308) + texture2D(tDiffuse, vUv - dir * 3.2307692308)) * 0.0702702703;
        gl_FragColor = s;
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurMat);
  quad.frustumCulled = false;
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const prevColor = new THREE.Color();

  function blur(src, dst, dx, dy) {
    blurMat.uniforms.tDiffuse.value = src.texture;
    blurMat.uniforms.dir.value.set(dx, dy);
    renderer.setRenderTarget(dst);
    renderer.render(quad, quadCam);
  }

  let enabled = true;
  return {
    update() {
      if (!enabled) return;
      const prevTarget = renderer.getRenderTarget(), prevAlpha = renderer.getClearAlpha();
      const prevAuto = renderer.shadowMap.autoUpdate, prevOverride = scene.overrideMaterial, prevFog = scene.fog;
      renderer.getClearColor(prevColor);
      renderer.shadowMap.autoUpdate = false;       // this pass must not redraw the 4096 key-light shadow map
      scene.overrideMaterial = depthMat;
      scene.fog = null;
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(rtA);
      renderer.clear();
      renderer.render(scene, cam);
      scene.overrideMaterial = prevOverride;
      scene.fog = prevFog;
      const k = 1.0 / RES;
      blur(rtA, rtB, 2.2 * k, 0); blur(rtB, rtA, 0, 2.2 * k);
      blur(rtA, rtB, 1.1 * k, 0); blur(rtB, rtA, 0, 1.1 * k);
      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(prevColor, prevAlpha);
      renderer.shadowMap.autoUpdate = prevAuto;
    },
    setOpacity(v) { planeMat.opacity = v; },
    setEnabled(on) { enabled = on; group.visible = on; },
  };
}
