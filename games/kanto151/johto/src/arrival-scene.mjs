import { createScenicKit } from './scenic-kit.mjs';
import { buildingPalette } from './building-palettes.mjs';
import { createJohtoMaterial } from './surface-materials.mjs';
import * as THREE from '../../vendor/three.module.js';
import { harborSurface, decorateDawnHarbor } from './dawn-scenery.mjs';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const ease = value => value * value * (3 - 2 * value);
export const DAWN_LAND = [[-40, -45], [40, -45], [38, -18], [27, -7], [15, 2], [7, 5], [-5, 4], [-13, 8], [-27, 7], [-40, -5]];

function inPolygon(x, z, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[i], [bx, bz] = points[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** The sea is scenery. Only the inset shore and the wooden landing are walkable. */
export function isDawnWalkable(x, z, radius = 0.47) {
  const deck = (px, pz) => px >= -2.04 && px <= 2.04 && pz >= 2.9 && pz <= 21.05;
  const ground = (px, pz) => inPolygon(px, pz, DAWN_LAND);
  for (const [dx, dz] of [[0, 0], [-radius, 0], [radius, 0], [0, -radius], [0, radius]]) {
    if (!deck(x + dx, z + dz) && !ground(x + dx, z + dz)) return false;
  }
  return true;
}

export function dawnHeight(x, z) { return Math.abs(x) <= 2.05 && z >= 3 && z <= 21.1 ? 0.38 : 0.29; }

function tools(host, parent, resources) {
  const box = (x, y, z, w, h, d, color, options, target = parent) => host.box(target, x, y, z, w, h, d, color, options);
  const cylinder = (x, y, z, radius, height, color, target = parent, sides = 8) => host.cylinder(target, x, y, z, radius, radius * 1.08, height, color, sides);
  const cone = (x, y, z, radius, height, color, target = parent) => host.cylinder(target, x, y, z, 0, radius, height, color, 7);
  const polygon = (points, y, color, key) => {
    const geometry = host.geometry(key, () => {
      const shape = new THREE.Shape();
      points.forEach(([x, z], index) => index ? shape.lineTo(x, -z) : shape.moveTo(x, -z));
      shape.closePath(); return new THREE.ShapeGeometry(shape);
    });
    const mesh = host.mesh(parent, geometry, host.material(color, { side: THREE.DoubleSide }), 0, y, 0);
    mesh.rotation.x = -Math.PI / 2; mesh.castShadow = false;
    return mesh;
  };
  let pathMaterial;
  const path = (points, width, color = 0xded0a8) => {
    pathMaterial ||= harborSurface(resources, 'sand');
    for (let index = 1; index < points.length; index++) {
      const a = points[index - 1], b = points[index], dx = b[0] - a[0], dz = b[1] - a[1];
      const strip = box((a[0] + b[0]) / 2, 0.287, (a[1] + b[1]) / 2, width, 0.035, Math.hypot(dx, dz), color);
      strip.material = pathMaterial;
      strip.rotation.y = Math.atan2(dx, dz);
      cylinder(b[0], 0.287, b[1], width / 2, 0.035, color, parent, 16).material = pathMaterial;
    }
  };
  let treeKit;
  const treeMaterials = new Map();
  const tree = (x, z, size = 1, color = 0x416c57) => {
    // The old three-crown tree fits at least +/-2.37m by +/-1.63m for every
    // authored crown rotation. This kit stays inside that measured envelope.
    if (!treeKit) { treeKit = createScenicKit(THREE); resources.add(treeKit); }
    const seed = ((Math.round(x * 3 + z * 5) % 4) + 4) % 4;
    const model = treeKit.tree({ kind: 'broadleaf', seed, width: 4.7, depth: 3.25, height: 5.6, trunkRadius: 0.1944, lowWoodHeight: 2.2, groundDepth: 0 });
    const palette = { bark: 0x6a5741, leaf: color === 0x416c57 ? [0x395f3e, 0x426b40, 0x517b43, 0x31573d][seed] : color };
    const group = new THREE.Group(); group.position.set(x, 0.25, z); group.scale.setScalar(size); parent.add(group);
    group.name = 'dawn-authored-tree'; group.userData.dawnTree = { x, z, size };
    for (const part of model.parts) {
      const tint = new THREE.Color(palette[part.slot]).multiplyScalar(part.tone ?? 1).getHex(), key = `${part.slot}:${tint}`;
      if (!treeMaterials.has(key)) {
        const material = createJohtoMaterial(THREE, { color: tint, region: 'wakaba', role: part.role, vertexColors: part.vertexColors, roughness: 1 });
        treeMaterials.set(key, material); resources.add(material);
      }
      host.mesh(group, part.geometry, treeMaterials.get(key), 0, 0, 0);
    }
  };
  const rock = (x, z, size = 1) => {
    const mesh = host.mesh(parent, host.geometry('dawn-rock', () => new THREE.DodecahedronGeometry(1, 0)), host.material(0x9eaa96), x, 0.32 + size * 0.2, z, size * 1.5, size * 0.55, size);
    mesh.rotation.y = x * 0.2; return mesh;
  };
  const lantern = (x, z) => {
    cylinder(x, 1.65, z, 0.07, 2.8, 0x7d6b50);
    box(x, 3.2, z, 0.5, 0.65, 0.5, 0xf3d894, { emissive: 0xf3d894 });
    box(x, 3.6, z, 0.75, 0.13, 0.75, 0x548b83);
  };
  let houseKit;
  const house = (x, z, { roof = 0x9c654d, size = 1 } = {}) => {
    const group = new THREE.Group(); group.position.set(x, 0.25, z); group.scale.setScalar(size); parent.add(group);
    group.name = 'dawn-authored-house'; group.userData.dawnHouse = { x, z, size };
    if (!houseKit) { houseKit = createScenicKit(THREE); resources.add(houseKit); }
    const model = houseKit.building({ kind: 'house', region: 'wakaba', width: 6, depth: 4.8, wallHeight: 3.6, roofHeight: 1.35, eave: 0.45, front: 1, wallStyle: 'plaster' });
    const palette = { ...buildingPalette('house', 'wakaba'), roof };
    for (const part of model.parts) {
      const color = new THREE.Color(palette[part.slot]).multiplyScalar(part.tone ?? 1).getHex(), glass = part.slot === 'glass';
      const material = createJohtoMaterial(THREE, { color, region: 'wakaba', role: part.role, vertexColors: part.vertexColors, roughness: glass ? 0.23 : 0.86, metalness: glass ? 0.12 : 0, ...(glass ? { emissive: 0xffd19a, emissiveIntensity: 0.04 } : {}) });
      resources.add(material);
      host.mesh(group, part.geometry, material, 0, 0, 0);
    }
    box(0, 0.12, 2.9, 1.6, 0.2, 0.8, 0xa29572, undefined, group);
    return group;
  };
  const bench = (x, z) => {
    box(x, 0.85, z, 3.2, 0.2, 0.8, 0x9d805c);
    box(x, 1.25, z - 0.38, 3.2, 0.65, 0.15, 0x9d805c);
    for (const dx of [-1.1, 1.1]) box(x + dx, 0.5, z, 0.17, 0.6, 0.6, 0x776b55);
  };
  const sign = (x, z, text) => {
    box(x, 1, z, 0.13, 1.6, 0.13, 0x89775a);
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 112;
    const context = canvas.getContext('2d'); if (!context) return;
    context.fillStyle = '#e8dfc2'; context.fillRect(0, 0, 512, 112);
    context.strokeStyle = '#8c997c'; context.lineWidth = 7; context.strokeRect(4, 4, 504, 104);
    context.fillStyle = '#3f5c50'; context.font = '600 42px Pretendard, "Malgun Gothic", sans-serif'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(text, 256, 58, 475);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
    resources.add(texture); resources.add(material);
    host.mesh(parent, host.geometry('dawn-sign', () => new THREE.PlaneGeometry(3.6, 0.79)), material, x, 1.85, z + 0.09);
  };
  return { box, cylinder, cone, polygon, path, tree, rock, lantern, house, bench, sign };
}

function makePier(host, parent, { x = 0, z = 12, length = 18, width = 4, rotation = 0, resources = host.regionalResources } = {}) {
  const group = new THREE.Group(); group.position.set(x, 0.38, z); group.rotation.y = rotation; parent.add(group);
  const { box, cylinder } = tools(host, group, new Set());
  const timber = harborSurface(resources, 'wood'), darkerTimber = timber.clone(); darkerTimber.color.setHex(0xc9b69a); resources.add(darkerTimber);
  const count = Math.round(length * 2);
  for (let index = 0; index < count; index++) {
    const zz = -length / 2 + (index + 0.5) * length / count;
    box(0, -0.11, zz, width, 0.22, length / count - 0.025, 0xffffff).material = index % 4 === 0 ? darkerTimber : timber;
    for (const side of [-1, 1]) box(side * (width / 2 - 0.3), 0.008, zz, 0.035, 0.012, 0.035, 0x536766);
  }
  const span = length / 6;
  const rope = host.geometry(`dawn-rope:${span}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.65, 0), new THREE.Vector3(0, 0.4, span / 2), new THREE.Vector3(0, 0.65, span)]), 10, 0.045, 5, false));
  for (let index = 0; index <= 6; index++) for (const side of [-1, 1]) {
    const zz = -length / 2 + index * span, xx = side * (width / 2 - 0.08);
    cylinder(xx, -0.4, zz, 0.13, 1.8, 0x927b5c);
    cylinder(xx, 0.53, zz, 0.18, 0.11, 0xe3d7b4);
    if (index < 6) host.mesh(group, rope, host.material(0xd9c79d), xx, 0, zz);
  }
  return group;
}

function makeFerry(host, parent) {
  const group = new THREE.Group(); parent.add(group);
  const { box, cylinder } = tools(host, group, new Set());
  const shape = new THREE.Shape();
  [[-2.15, 5.3], [2.15, 5.3], [2.35, -3.8], [0, -7], [-2.35, -3.8]].forEach(([x, z], index) => index ? shape.lineTo(x, -z) : shape.moveTo(x, -z)); shape.closePath();
  const hullGeometry = host.geometry('dawn-ferry-hull', () => new THREE.ExtrudeGeometry(shape, { depth: 1.3, bevelEnabled: true, steps: 1, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 1 }));
  const hull = host.mesh(group, hullGeometry, host.material(0xf1e6c8), 0, -0.6, 0); hull.rotation.x = -Math.PI / 2;
  const stripeGeometry = host.geometry('dawn-ferry-stripe', () => new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false }));
  const stripe = host.mesh(group, stripeGeometry, host.material(0x437d80), 0, -0.62, 0); stripe.rotation.x = -Math.PI / 2;
  box(0, 0.84, -0.2, 3.7, 0.18, 8.2, 0xd4bc8d); box(0, 1.84, -0.5, 3.45, 1.9, 5.2, 0xefe3c3); box(0, 2.9, -0.5, 3.9, 0.3, 5.65, 0x477e7d);
  for (const x of [-1.74, 1.74]) for (const z of [-2.05, -0.55, 0.95]) box(x, 2.08, z, 0.045, 0.7, 1.05, 0xc5d3ad, { emissive: 0xc5d3ad });
  for (const x of [-0.9, 0.9]) box(x, 2.08, -3.12, 1.1, 0.74, 0.045, 0xc5d3ad, { emissive: 0xc5d3ad });
  box(0.55, 3.55, 0.7, 0.55, 1, 0.65, 0xe8dfc9); box(0.55, 4.07, 0.7, 0.68, 0.12, 0.78, 0x427b80);
  cylinder(-0.7, 3.7, -1.2, 0.055, 1.6, 0x777e6d); box(-0.34, 4.08, -1.2, 0.7, 0.4, 0.045, 0x8bbfb1);
  for (const x of [-1.92, 1.92]) { for (const z of [3, 4.8]) cylinder(x, 1.36, z, 0.04, 1.05, 0xf4ebd2); box(x, 1.87, 3.9, 0.075, 0.075, 1.8, 0xf4ebd2); }
  box(0, 1.87, 4.8, 3.9, 0.075, 0.075, 0xf4ebd2);
  const tire = host.geometry('dawn-ferry-tire', () => new THREE.TorusGeometry(0.34, 0.12, 5, 12));
  for (const z of [-1.5, 2.2]) { const mesh = host.mesh(group, tire, host.material(0x4d5656), -2.3, 0.32, z); mesh.rotation.y = Math.PI / 2; }
  group.userData.arrivalFerry = true;
  return group;
}

function makeSea(host, parent, night = false, resources = host.regionalResources) {
  const { box } = tools(host, parent, new Set());
  const sea = box(0, -0.58, 0, 230, 0.06, 230, night ? 0x204f68 : 0x6ba9aa);
  sea.material = harborSurface(resources, night ? 'night' : 'sea');
  sea.onBeforeRender = () => {
    const time = host.reducedMotion ? 0 : host.elapsed;
    if (sea.material.userData.johtoTime) sea.material.userData.johtoTime.value = time;
  };
  sea.castShadow = false; sea.receiveShadow = false;
  // Shore wash and broken ripples belong to the water material, rather than
  // dozens of stationary, evenly spaced white bars across the open sea.
  return sea;
}

function batchBackdrop(parent, excluded = []) {
  const skip = new Set(excluded), groups = new Map(), batches = [];
  parent.updateMatrixWorld(true);
  const inverse = parent.matrixWorld.clone().invert();
  parent.traverse(mesh => {
    if (!mesh.isMesh || mesh.isInstancedMesh || Array.isArray(mesh.material)) return;
    for (let node = mesh; node && node !== parent; node = node.parent) if (skip.has(node)) return;
    const key = [mesh.geometry.uuid, mesh.material.uuid, mesh.castShadow, mesh.receiveShadow].join(':');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(mesh);
  });
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const first = meshes[0], batch = new THREE.InstancedMesh(first.geometry, first.material, meshes.length), matrix = new THREE.Matrix4();
    batch.castShadow = first.castShadow; batch.receiveShadow = first.receiveShadow;
    meshes.forEach((mesh, index) => { matrix.multiplyMatrices(inverse, mesh.matrixWorld); batch.setMatrixAt(index, matrix); mesh.removeFromParent(); });
    batch.instanceMatrix.needsUpdate = true; batch.computeBoundingSphere(); batch.computeBoundingBox();
    parent.add(batch); batches.push(batch);
  }
  return batches;
}

/** A small invented port, kept separate from the five expedition regions and their story progress. */
export function buildDawnHarbor(host, { parent = host.level, collisions = true, resources = host.regionalResources } = {}) {
  const { box, cylinder, cone, polygon, path, tree, rock, lantern, house, bench, sign } = tools(host, parent, resources);
  makeSea(host, parent, false, resources);
  polygon(DAWN_LAND.map(([x, z]) => [x * 1.025, z + 1.1]), -0.5, 0x568f89, 'dawn-shallow-water');
  polygon(DAWN_LAND.map(([x, z]) => [x * 1.01, z + 0.45]), -0.12, 0xa19d78, 'dawn-wet-shore');
  polygon(DAWN_LAND, 0.25, 0xb4a781, 'dawn-land-outline');
  const grass = polygon([[-40, -45], [40, -45], [38, -18], [27, -7], [15, 1], [7, 3], [-5, 2], [-13, 6], [-27, 5], [-40, -5]], 0.265, 0x89a87b, 'dawn-land-grass');
  grass.material = harborSurface(resources, 'grass');
  path([[0, 5], [0, -4], [2, -12], [1.5, -25]], 3.3);
  path([[0, -4], [-6, -4], [-12, -3]], 2.7); path([[0, -5], [6, -7], [13, -9]], 2.3);
  makePier(host, parent, { resources }); house(-12, -7, { roof: 0x9a6048 }); house(14, -13, { roof: 0x4e7165, size: 0.78 });
  if (collisions) host.solids.push({ x: -12, z: -7, halfWidth: 3.4, halfDepth: 2.8 }, { x: 14, z: -13, halfWidth: 2.65, halfDepth: 2.3 });
  for (const [x, z, size] of [[-23, -2, 1.1], [-25, -11, 1.2], [-21, -19, 1.1], [-15, -23, 1.3], [-10, -24, 1.1], [-5, -28, 1.4], [5, -29, 1.3], [10, -23, 1.1], [19, -23, 1.3], [25, -18, 1.2], [29, -11, 1.1], [-29, -26, 1.5], [31, -29, 1.5]]) {
    tree(x, z, size); if (collisions) host.solid(x, z, size * 0.45);
  }
  for (const [x, z, size] of [[-9, 2, 0.8], [11, 1, 0.65], [-20, -12, 0.6], [21, -7, 1], [-6, -16, 0.55]]) { rock(x, z, size); if (collisions) host.solid(x, z, size * 0.75); }
  for (let index = 0; index < 7; index++) {
    const x = 8.5 + index * 0.65, z = -2 - Math.sin(index) * 0.45;
    cylinder(x, 0.48, z, 0.025, 0.4, 0x6e8b65);
    host.mesh(parent, host.geometry('dawn-flower', () => new THREE.IcosahedronGeometry(0.12, 0)), host.material(index % 2 ? 0xdddca3 : 0xe4ba8b), x, 0.73, z);
  }
  bench(-8, 1); lantern(-3, 4); lantern(3, -13); lantern(-15, -3);
  if (collisions) host.solids.push({ x: -8, z: 1, halfWidth: 1.6, halfDepth: 0.5 });
  for (const [x, z] of [[-5, 5], [-5.8, 5], [-5, 4.1], [11, -10]]) { box(x, 0.67, z, 0.8, 0.8, 0.8, 0xb69a70); if (collisions) host.solid(x, z, 0.48); }
  for (const x of [-1, 4]) { cylinder(x, 2.35, -19, 0.13, 4.2, 0x89775a); if (collisions) host.solid(x, -19, 0.17); }
  box(1.5, 4.4, -19, 5.9, 0.32, 0.35, 0x89775a); box(1.5, 4.65, -19, 5.2, 0.23, 0.48, 0x78906b);
  for (const [x, z, width, height, color] of [[-27, -48, 23, 9, 0x708f82], [26, -54, 27, 12, 0x79988c], [-3, -65, 32, 14, 0x91a99a]]) {
    host.mesh(parent, host.geometry('dawn-distant-hill', () => new THREE.IcosahedronGeometry(1, 1)), host.material(color), x, -1, z, width, height, width * 0.6);
  }
  const guide = new THREE.Group(); guide.position.set(-3.5, 0.3, 1); parent.add(guide);
  cylinder(0, 0.7, 0, 0.28, 0.85, 0x477d83, guide);
  host.mesh(guide, host.geometry('dawn-guide-head', () => new THREE.SphereGeometry(0.23, 7, 6)), host.material(0xd2ba91), 0, 1.4, 0);
  cylinder(0, 1.6, 0, 0.38, 0.1, 0xe1cd9b, guide);
  for (const dx of [-0.15, 0.15]) box(dx, 0.22, 0, 0.14, 0.42, 0.17, 0x4b5e55, undefined, guide);
  if (collisions) host.solid(-3.5, 1, 0.32);
  sign(4.9, -16.4, '연두마을 방면'); sign(-8.5, -2.3, '쉬어 가는 집');
  decorateDawnHarbor(host, parent, resources, { collisions });
  const ferry = makeFerry(host, parent); ferry.position.set(7, 0, 20);
  box(3.5, 0.54, 18, 3.5, 0.18, 1.45, 0xbba075);
  // A rope across the decorative gangway keeps the sea boundary legible from the landing.
  box(2.1, 0.94, 18, 0.1, 0.08, 1.5, 0xd9c79d);
  return { ferry, guide };
}

function buildKantoDeparture(host, parent, resources) {
  const { polygon, path, house, bench, tree, rock, lantern } = tools(host, parent, resources);
  makeSea(host, parent, false, resources);
  polygon([[-35, -31], [-14, -29], [-2, -20], [4, -6], [4, 12], [-4, 28], [-35, 28]], 0.25, 0x94ab83, 'arrival-kanto-land');
  path([[-28, 17], [-18, 12], [-10, 5], [-3, 0], [4, -2]], 3);
  house(-9, -5, { roof: 0x477e7d, size: 0.78 }); bench(-16, -1);
  makePier(host, parent, { x: 11, z: -2, length: 19, width: 3.4, rotation: Math.PI / 2, resources });
  for (const row of [[-25, -16, 1.2], [-18, -20, 1], [-9, -19, 0.9], [-26, 2, 1], [-25, 21, 0.9], [-6, 17, 0.8]]) tree(...row);
  for (const row of [[-1, 8, 1], [-20, -8, 0.7], [-13, 18, 0.6]]) rock(...row);
  lantern(-2, 0); lantern(15, -0.4);
  const ferry = makeFerry(host, parent); ferry.position.set(22, 0, -4.2);
  return { ferry };
}

function buildNightCrossing(host, parent, resources) {
  makeSea(host, parent, true, resources);
  const ferry = makeFerry(host, parent); ferry.rotation.y = -0.3;
  const moon = host.mesh(parent, host.geometry('arrival-moon', () => new THREE.SphereGeometry(2.7, 16, 12)), host.material(0xe3e8cd, { basic: true }), -23, 23, -45); moon.castShadow = false;
  const stars = host.geometry('arrival-stars', () => {
    const data = [];
    for (let index = 0; index < 72; index++) { const seed = Math.sin(index * 23.17) * 43758.5, fraction = seed - Math.floor(seed); data.push(-70 + index * 17.13 % 140, 23 + fraction * 35, -50 - index * 7.2 % 40); }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(data, 3)); return geometry;
  });
  const starMaterial = new THREE.PointsMaterial({ color: 0xd7e1cf, size: 0.13 }); resources.add(starMaterial); parent.add(new THREE.Points(stars, starMaterial));
  const material = new THREE.MeshBasicMaterial({ color: 0x97d5c8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }); resources.add(material);
  const geometry = host.geometry('arrival-one-sea-glimpse', () => new THREE.RingGeometry(2.6, 2.85, 48, 1, 0, Math.PI * 1.3));
  const glimpse = host.mesh(parent, geometry, material, 8, -0.49, -5); glimpse.rotation.x = -Math.PI / 2; glimpse.castShadow = false;
  for (let index = 0; index < 4; index++) {
    const wake = host.box(parent, index % 2 ? -1.1 : 1.1, -0.51, 7 + index * 3.2, 0.1, 0.012, 3.8, 0x80aaa8, { opacity: 0.6 }); wake.rotation.y = index % 2 ? -0.14 : 0.14; wake.castShadow = false;
  }
  return { ferry, glimpse };
}

/** Uses the caller's update loop and GPU pools. It has no save, progression or navigation dependency. */
export class ArrivalSequence {
  constructor(host) { this.host = host; this.active = false; this.shot = -1; this.elapsed = 0; this.duration = 16; this.resources = new Set(); this.batches = []; }
  get status() { return Object.freeze({ active: this.active, shot: this.shot, elapsed: this.elapsed, duration: this.duration }); }

  start({ onShot, onComplete } = {}) {
    const host = this.host;
    if (host.disposed) return false;
    this.cancel();
    this.saved = { region: host.region, position: host.player.position.clone(), rotation: host.player.rotation.clone(), playerVisible: host.player.visible, partnerRotation: host.partner?.rotation.clone(), orbit: { ...host.orbit }, camera: host.camera.position.clone(), focus: host.focus.clone(), movementLocked: host.movementLocked, levelVisible: host.level.visible, actorsVisible: host.actors.visible, markersVisible: host.markers.visible, memoryVisible: host.memoryGroup.visible, cueVisible: host.cueGroup.visible, sky: host.scene.background.clone(), fog: host.scene.fog.clone(), sunColor: host.sun.color.clone(), sunIntensity: host.sun.intensity, sunPosition: host.sun.position.clone(), hemiColor: host.hemi.color.clone(), hemiGroundColor: host.hemi.groundColor.clone(), hemiIntensity: host.hemi.intensity, rimIntensity: host.rim.intensity, exposure: host.renderer.toneMappingExposure };
    this.onShot = onShot; this.onComplete = onComplete; this.active = true; this.elapsed = 0; this.shot = -1;
    host.movementLocked = true; host.keys.clear(); host.setMove(0, 0); host.moving = false;
    host.level.visible = host.actors.visible = host.markers.visible = host.memoryGroup.visible = host.cueGroup.visible = false;
    this.group = new THREE.Group(); this.group.name = 'development-arrival-sequence'; host.scene.add(this.group);
    this.setShot(0); this.draw();
    return true;
  }

  clearShot() {
    const host = this.host;
    if (host.player.parent !== host.actors) host.actors.add(host.player);
    for (const batch of this.batches) batch.dispose(); this.batches = [];
    this.group?.clear();
    for (const resource of this.resources) resource.dispose(); this.resources.clear();
    this.props = null;
  }

  setShot(index) {
    const host = this.host; this.clearShot(); this.shot = index;
    const sky = index === 1 ? 0x17354c : index === 0 ? 0xc0aa99 : 0x9bb7b0;
    host.scene.background.setHex(sky); host.scene.fog = new THREE.FogExp2(sky, index === 1 ? 0.009 : index === 0 ? 0.006 : 0.0096);
    host.hemi.intensity = index === 1 ? 0.75 : index === 0 ? 1.5 : 1.55; host.sun.intensity = index === 1 ? 0.5 : index === 0 ? 2.5 : 2;
    host.hemi.color.setHex(index === 1 ? 0x9bbad3 : 0xc7dee1); host.hemi.groundColor.setHex(0x536650); host.rim.intensity = index === 1 ? 0.35 : 0.65;
    host.renderer.toneMappingExposure = index === 1 ? 1.08 : 1.04;
    host.sun.color.setHex(index === 0 ? 0xffbf87 : index === 1 ? 0x9ab4dd : 0xffd4a1); host.sun.position.set(-28, index === 0 ? 16 : index === 1 ? 35 : 19, index < 2 ? 20 : 8);
    this.props = index === 0 ? buildKantoDeparture(host, this.group, this.resources) : index === 1 ? buildNightCrossing(host, this.group, this.resources) : buildDawnHarbor(host, { parent: this.group, collisions: false, resources: this.resources });
    this.batches = batchBackdrop(this.group, [this.props.ferry, this.props.glimpse]);
    if (index < 2) { this.props.ferry.add(host.player); host.player.position.set(-0.2, 0.95, 3.3); }
    else { this.group.add(host.player); host.player.position.set(0, 0.38, 17); host.player.visible = index === 3; }
    host.player.rotation.set(0, 0, 0); if (host.partner) host.partner.rotation.y = Math.PI;
    this.onShot?.(Object.freeze({ shot: index, elapsed: this.elapsed, duration: this.duration }));
  }

  draw() {
    if (!this.active) return;
    const host = this.host, progress = host.reducedMotion ? 0.65 : ease((this.elapsed % 4) / 4), wide = host.camera.aspect > 1.1;
    let target, from;
    if (this.shot === 0) { target = new THREE.Vector3(wide ? 8 + progress * 4 : 18 + progress * 6, 1, -1); from = new THREE.Vector3(41, 24, 42); this.props.ferry.position.set(22 + progress * 7, 0, -4.2 - progress * 3); }
    else if (this.shot === 1) { const time = (this.elapsed % 4) / 4; target = new THREE.Vector3(0, 4, -7); from = new THREE.Vector3(20, 16, 31); this.props.glimpse.material.opacity = time > 0.3 && time < 0.82 ? Math.sin((time - 0.3) / 0.52 * Math.PI) * 0.48 : 0; }
    else if (this.shot === 2) { target = new THREE.Vector3(0, 1, -3); from = new THREE.Vector3(34 - progress * 4, 26 - progress * 3, 41 - progress * 5); this.props.ferry.position.z = 32 - progress * 12; }
    else { target = new THREE.Vector3(0, 1, 0); from = new THREE.Vector3(18 - progress * 3, 21, 37); }
    if (!wide) from.sub(target).multiplyScalar(1.32).add(target);
    if (!host.reducedMotion) { this.props.ferry.position.y = Math.sin(this.elapsed * 1.1) * 0.035; this.props.ferry.rotation.z = Math.sin(this.elapsed * 0.8) * 0.008; }
    host.focus.copy(target); host.camera.position.copy(from); host.camera.lookAt(target);
  }

  update(dt) {
    if (!this.active) return false;
    this.elapsed = Math.min(this.duration, this.elapsed + dt);
    if (this.elapsed >= this.duration) { this.finish(); return false; }
    const index = Math.min(3, Math.floor(this.elapsed / 4)); if (index !== this.shot) this.setShot(index);
    this.draw(); return true;
  }

  restore() {
    const host = this.host, saved = this.saved;
    this.clearShot(); this.group?.removeFromParent(); this.group = null; host.player.visible = saved?.playerVisible ?? true;
    if (!saved) return;
    host.level.visible = saved.levelVisible; host.actors.visible = saved.actorsVisible; host.markers.visible = saved.markersVisible; host.memoryGroup.visible = saved.memoryVisible; host.cueGroup.visible = saved.cueVisible;
    host.scene.background.copy(saved.sky); host.scene.fog = saved.fog;
    host.sun.color.copy(saved.sunColor); host.sun.intensity = saved.sunIntensity; host.sun.position.copy(saved.sunPosition); host.hemi.color.copy(saved.hemiColor); host.hemi.groundColor.copy(saved.hemiGroundColor); host.hemi.intensity = saved.hemiIntensity; host.rim.intensity = saved.rimIntensity; host.renderer.toneMappingExposure = saved.exposure;
    host.orbit = { ...saved.orbit }; host.player.position.copy(saved.position); host.player.rotation.copy(saved.rotation); if (host.partner && saved.partnerRotation) host.partner.rotation.copy(saved.partnerRotation);
    host.camera.position.copy(saved.camera); host.focus.copy(saved.focus); host.camera.lookAt(host.focus); host.movementLocked = saved.movementLocked;
    host.setMove(0, 0); host.keys.clear(); this.saved = null;
  }

  finish() {
    if (!this.active) return false;
    const host = this.host, callback = this.onComplete;
    this.active = false; this.elapsed = this.duration; this.shot = 3; this.restore(); this.onShot = this.onComplete = null;
    host.setRegion('dawn'); host.movementLocked = false; host.setPlayerPosition(0, 17);
    callback?.(); return true;
  }

  skip() { return this.finish(); }
  cancel() {
    if (!this.active) return false;
    this.active = false; this.restore(); this.onShot = this.onComplete = null; return true;
  }
}
