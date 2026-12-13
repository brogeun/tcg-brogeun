import * as THREE from '../../vendor/three.module.js';
import {createJohtoMaterial} from './surface-materials.mjs';

// Small, locally drawn surfaces keep the harbor independent of remote art assets.
// Every texture/material belongs to the current region or cinematic shot.
export function harborSurface(resources, kind) {
  if (kind !== 'wood') {
    const water = kind === 'sea' || kind === 'night';
    const colors = { grass: 0x747e53, sand: 0xc0ae84, sea: 0x3f7a76, night: 0x234c60 };
    const material = createJohtoMaterial(THREE, { color: colors[kind], region: 'dawn', role: water ? 'water' : kind === 'sand' ? 'path' : 'ground', roughness: water ? 0.42 : 0.96, metalness: water ? 0.03 : 0 });
    if (kind === 'night') material.userData.johtoWaterLight.value = 0.38;
    resources.add(material);
    return material;
  }

  const colors = { grass: '#60836a', sand: '#c6b58d', wood: '#9a7752', sea: '#286b7c', night: '#153f59' };
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const material = new THREE.MeshStandardMaterial({ color: ctx ? 0xffffff : colors[kind], roughness: kind === 'sea' || kind === 'night' ? 0.58 : 0.94, metalness: kind === 'sea' || kind === 'night' ? 0.08 : 0 });
  resources.add(material);
  if (!ctx) return material;
  let seed = 151;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  ctx.fillStyle = colors[kind]; ctx.fillRect(0, 0, 256, 256);
  if (kind === 'sea' || kind === 'night') {
    for (let row = 0; row < 14; row++) for (let col = 0; col < 4; col++) {
      const x = col * 64 + random() * 30, y = row * 19 + random() * 7;
      ctx.strokeStyle = kind === 'night' ? '#437286' : '#67a5ad'; ctx.globalAlpha = 0.18 + random() * 0.24; ctx.lineWidth = 0.8 + random();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 9, y - 2, x + 19 + random() * 12, y); ctx.stroke();
    }
  } else if (kind === 'wood') {
    for (let i = 0; i < 110; i++) {
      const y = random() * 256; ctx.strokeStyle = i % 3 ? '#c4a478' : '#634d38'; ctx.globalAlpha = 0.1 + random() * 0.16;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(70, y - 3, 150, y + 4, 256, y); ctx.stroke();
    }
  } else {
    for (let i = 0; i < 1400; i++) {
      ctx.globalAlpha = random() * 0.15; ctx.fillStyle = i % 2 ? '#e2d4a7' : '#244b3b';
      ctx.fillRect(random() * 256, random() * 256, 1 + random() * 3, 1 + random() * 2);
    }
    if (kind === 'grass') for (let i = 0; i < 75; i++) {
      const x = random() * 256, y = random() * 256; ctx.strokeStyle = '#acc293'; ctx.globalAlpha = 0.2;
      ctx.beginPath(); ctx.moveTo(x - 1, y - 3); ctx.lineTo(x, y); ctx.lineTo(x + 2, y - 2); ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.setScalar(kind === 'grass' || kind === 'sand' ? 0.19 : kind === 'wood' ? 1 : 18);
  resources.add(texture); material.map = texture;
  return material;
}

export function decorateDawnHarbor(host, parent, resources, { collisions = true } = {}) {
  const box = (x, y, z, w, h, d, color, options) => host.box(parent, x, y, z, w, h, d, color, options);
  const cylinder = (x, y, z, r, h, color, sides = 10) => host.cylinder(parent, x, y, z, r, r * 1.07, h, color, sides);
  const stone = host.geometry('dawn-shore-stone', () => new THREE.IcosahedronGeometry(1, 0));
  const leaves = host.geometry('dawn-small-leaves', () => new THREE.IcosahedronGeometry(1, 0));
  const flower = host.geometry('dawn-small-flower', () => new THREE.IcosahedronGeometry(0.09, 0));
  const boulder = (x, z, size, color = 0x849482) => {
    const mesh = host.mesh(parent, stone, host.material(color), x, 0.05, z, size, size * 0.52, size * 0.8); mesh.rotation.y = x * 0.7;
  };
  // The shore edge has a wet lower course; the existing land and safe walking
  // polygon remain exactly the same. None of these stones crosses the pier.
  for (const [x, z, s] of [[-14, 7.4, 1.1], [-17, 7.7, 0.8], [-22, 7.1, 1.4], [-27, 6.6, 0.9], [-31, 3.9, 1.6], [8, 4.4, 0.7], [12, 2.2, 1.0], [17, 0.1, 1.3], [23, -4.1, 0.9], [27, -7.8, 1.3]]) boulder(x, z, s);
  for (const [x, z, count] of [[-18, 4.5, 5], [11, 0, 6], [20, -5.5, 5], [-15, -16, 7], [7.5, -18, 4]]) {
    for (let i = 0; i < count; i++) {
      const px = x + Math.cos(i * 2.4) * (0.4 + i * 0.18), pz = z + Math.sin(i * 2.4) * (0.35 + i * 0.15);
      const shrub = host.mesh(parent, leaves, host.material(i % 2 ? 0x64845b : 0x789666), px, 0.48, pz, 0.5, 0.32, 0.5); shrub.rotation.y = i;
      for (let j = 0; j < 3; j++) host.mesh(parent, flower, host.material(j % 2 ? 0xe7c17e : 0xefe1b1), px + (j - 1) * 0.18, 0.76 + j % 2 * 0.06, pz + (j % 2) * 0.2);
    }
  }
  // Quiet details around the houses, outside the guide and shelter approaches.
  for (const [x, z] of [[-15.2, -4.3], [-8.8, -5.7], [16.5, -11.4]]) {
    cylinder(x, 0.55, z, 0.35, 0.55, 0x9e7057);
    host.mesh(parent, leaves, host.material(0x709263), x, 0.96, z, 0.49, 0.33, 0.49);
  }
  for (const [x, z] of [[-7.0, 4.8], [-7.9, 4.5]]) {
    cylinder(x, 0.8, z, 0.38, 1.05, 0x98734e);
    for (const y of [0.43, 1.15]) cylinder(x, y, z, 0.4, 0.07, 0x536b67);
    if (collisions) host.solid(x, z, 0.4);
  }
  const coil = host.geometry('dawn-mooring-coil', () => new THREE.TorusGeometry(0.31, 0.045, 5, 18));
  for (const [x, z] of [[-6.8, 4.5], [-5.4, 4.5]]) {
    const rope = host.mesh(parent, coil, host.material(0xd4bc87), x, 1.39, z); rope.rotation.x = -Math.PI / 2;
  }
  // Low fences frame the garden and the open gate, without fencing the route.
  for (const [x, z, length] of [[-17.5, -2.6, 5], [11.5, -15.7, 5.5], [-7.3, -18.2, 5]]) {
    for (let i = 0; i <= 3; i++) box(x - length / 2 + i * length / 3, 0.8, z, 0.13, 1.1, 0.13, 0x82765a);
    for (const y of [0.65, 1.08]) box(x, y, z, length, 0.09, 0.1, 0xa09571);
    if (collisions) host.solids.push({ x, z, halfWidth: length / 2, halfDepth: 0.1 });
  }
  // A modest harbor light is a landmark, not an extra mission or travel gate.
  const x = 14, z = 0.3;
  cylinder(x, 0.45, z, 1.3, 0.4, 0x8a967e, 8);
  cylinder(x, 2.15, z, 0.68, 3.5, 0xd9cfaa, 8);
  cylinder(x, 3.65, z, 0.8, 0.22, 0x4a7772, 8);
  cylinder(x, 4.1, z, 0.53, 0.7, 0xf4d795, 8).material = host.material(0xf4d795, { emissive: 0xffc577 });
  host.cylinder(parent, x, 4.65, z, 0.04, 0.95, 0.45, 0x4a7772, 8);
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) box(x + Math.cos(a) * 0.54, 4.1, z + Math.sin(a) * 0.54, 0.07, 0.8, 0.07, 0x536f62);
  if (collisions) host.solid(x, z, 1.3);
  // Worn stepping stones stay flat and never change movement or interaction.
  for (const [px, pz, s] of [[-2.8, -4, 0.42], [-5.1, -4, 0.5], [-7.3, -3.5, 0.4], [0.2, -9.7, 0.38], [0.9, -13.2, 0.45]]) {
    const mesh = host.mesh(parent, stone, host.material(0xb8b498), px, 0.32, pz, s, 0.03, s * 0.7); mesh.rotation.y = px;
  }
  return { harborLight: [x, z] };
}
