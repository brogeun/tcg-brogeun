// In-memory field actors. This module never imports a save, inventory or battle state.
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const finite = (n, fallback = 0) => Number.isFinite(Number(n)) ? Number(n) : fallback;

export function normalizeHabitat(config) {
  const x = finite(config.x), z = finite(config.z), radius = Math.max(.6, finite(config.radius, 3));
  const h = config.habitat || {};
  const minX = finite(h.minX, finite(h.x, x) - finite(h.halfWidth, radius));
  const maxX = finite(h.maxX, finite(h.x, x) + finite(h.halfWidth, radius));
  const minZ = finite(h.minZ, finite(h.z, z) - finite(h.halfDepth, radius));
  const maxZ = finite(h.maxZ, finite(h.z, z) + finite(h.halfDepth, radius));
  return Object.freeze({ minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX), minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ) });
}

export function inHabitat(config, x, z) {
  const h = config.habitat;
  return Number.isFinite(x) && Number.isFinite(z) && x >= h.minX && x <= h.maxX && z >= h.minZ && z <= h.maxZ;
}

export function activeAt(config, timeOfDay = 'day') {
  return !config.period || config.period === 'any' || config.period === 'both' || config.period === timeOfDay;
}

export function createRoamer(config, index = 0, walkable = () => true) {
  const normalized = Object.freeze({ ...config, habitat: normalizeHabitat(config), speed: clamp(finite(config.speed, .72 + index % 3 * .12), .3, 1.8) });
  let x = clamp(finite(config.x), normalized.habitat.minX, normalized.habitat.maxX), z = clamp(finite(config.z), normalized.habitat.minZ, normalized.habitat.maxZ);
  if (!walkable(x, z)) {
    let best = null, distance = Infinity;
    const h = normalized.habitat;
    for (let nz = h.minZ; nz <= h.maxZ; nz += .4) for (let nx = h.minX; nx <= h.maxX; nx += .4) {
      const d = (nx - x) ** 2 + (nz - z) ** 2;
      if (d < distance && walkable(nx, nz)) { best = { x: nx, z: nz }; distance = d; }
    }
    if (!best) return null;
    ({ x, z } = best);
  }
  return { config: normalized, x, z, targetX: x, targetZ: z, yaw: index * 1.8, mode: 'rest', timer: .8 + index * .27, cooldown: 0, waryCooldown: 0, reserved: false, rng: (index + 1) * 7919, travel: 0 };
}

function random(roamer) {
  roamer.rng = (Math.imul(roamer.rng, 1664525) + 1013904223) >>> 0;
  return roamer.rng / 4294967296;
}

function chooseTarget(r, walkable, away = null) {
  const h = r.config.habitat;
  for (let i = 0; i < 12; i++) {
    const angle = away ? Math.atan2(r.z - away.z, r.x - away.x) + (random(r) - .5) * .8 : random(r) * Math.PI * 2;
    const distance = away ? 1.6 + random(r) : .7 + random(r) * 2.6;
    const x = clamp(r.x + Math.cos(angle) * distance, h.minX, h.maxX), z = clamp(r.z + Math.sin(angle) * distance, h.minZ, h.maxZ);
    if (Math.hypot(x - r.x, z - r.z) < .3 || !walkable(x, z)) continue;
    r.targetX = x; r.targetZ = z; return true;
  }
  return false;
}

export function updateRoamer(r, dt, { player = { x: Infinity, z: Infinity }, timeOfDay = 'day', walkable = () => true, locked = false, reducedMotion = false } = {}) {
  dt = clamp(finite(dt), 0, .06);
  if (locked || r.reserved) return r;
  r.cooldown = Math.max(0, r.cooldown - dt);
  if (r.cooldown > 0) return r;
  r.waryCooldown = Math.max(0, r.waryCooldown - dt);
  // As in Kanto, an already spawned actor stays active across day/night changes.
  if (r.mode === 'sleep') { r.mode = 'rest'; r.timer = .3; }
  if (reducedMotion) return r;
  if (Math.hypot(r.x - player.x, r.z - player.z) < 2.25 && r.waryCooldown === 0 && chooseTarget(r, walkable, player)) {
    r.mode = 'wary'; r.waryCooldown = 4.5;
  }
  if (r.mode === 'rest') {
    r.timer -= dt;
    if (r.timer <= 0 && chooseTarget(r, walkable)) r.mode = 'walk';
    else if (r.timer <= 0) r.timer = .8;
    return r;
  }
  const dx = r.targetX - r.x, dz = r.targetZ - r.z, distance = Math.hypot(dx, dz);
  if (distance < .06) { r.mode = 'rest'; r.timer = 1.8 + random(r) * 2.8; return r; }
  const step = Math.min(distance, r.config.speed * (r.mode === 'wary' ? 1.35 : 1) * dt);
  const x = r.x + dx / distance * step, z = r.z + dz / distance * step;
  if (!inHabitat(r.config, x, z) || !walkable(x, z)) { r.mode = 'rest'; r.timer = .7; return r; }
  r.x = x; r.z = z; r.yaw = Math.atan2(dx, dz); r.travel += step;
  return r;
}

export function reserveRoamer(r) {
  if (!r || r.reserved || r.cooldown > 0) return false;
  r.reserved = true; return true;
}

export function releaseRoamer(r, { cooldown = 8 } = {}) {
  if (!r?.reserved) return false;
  r.reserved = false; r.cooldown = clamp(finite(cooldown, 8), 0, 180); r.mode = 'rest'; r.timer = 1.1;
  r.targetX = r.x; r.targetZ = r.z;
  return true;
}

export function snapshotRoamer(r) {
  return Object.freeze({ key: r.config.key, speciesId: r.config.speciesId, medium: r.config.medium || 'ground', legendaryRoamer: Boolean(r.config.legendaryRoamer), shiny: Boolean(r.shiny), x: r.x, z: r.z, yaw: r.yaw, mode: r.mode, habitat: Object.freeze({ ...r.config.habitat }), period: r.config.period || 'any', reserved: r.reserved, cooldown: r.cooldown, travel: r.travel });
}
