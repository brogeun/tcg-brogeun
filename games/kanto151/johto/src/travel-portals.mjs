import * as THREE from '../../vendor/three.module.js';

const PORTAL_VERTEX = `
  varying vec2 vLocal;
  void main() {
    vLocal = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PORTAL_FRAGMENT = `
  uniform float uTime;
  uniform float uMotion;
  uniform float uAvatarFade;
  varying vec2 vLocal;
  void main() {
    vec2 p = vLocal / vec2(1.67, 2.58);
    float r = length(p);
    float angle = atan(p.y, p.x);
    float t = uTime * uMotion;
    float ripple = sin(angle * 7.0 - t * 1.7) * 0.010 + sin(angle * 13.0 + t * 0.8) * 0.006;
    float edge = abs(r - 1.0 - ripple);
    float halo = exp(-edge * 7.0) * 0.33;
    float rim = exp(-edge * 24.0);
    float core = exp(-edge * 90.0);
    float inside = 1.0 - smoothstep(0.88, 1.0, r);
    float spiral = pow(max(0.0, sin(angle * 3.0 + r * 15.0 - t * 0.85)), 6.0);
    float spiral2 = pow(max(0.0, sin(angle * 2.0 - r * 18.0 + t * 0.62)), 9.0);
    float mist = (spiral * 0.13 + spiral2 * 0.07) * smoothstep(0.05, 0.8, r) * inside;
    vec3 deep = mix(vec3(0.018, 0.036, 0.13), vec3(0.027, 0.10, 0.25), r);
    vec3 color = deep * inside + vec3(0.05, 0.24, 0.84) * halo * 1.5;
    color += vec3(0.04, 0.29, 1.0) * rim + vec3(0.48, 0.88, 1.0) * core;
    color += vec3(0.12, 0.45, 0.92) * mist;
    float alpha = min(0.97, inside * 0.91 * uAvatarFade + halo + rim * 0.88 + mist * uAvatarFade);
    if (alpha < 0.012) discard;
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const GROUND_FRAGMENT = `
  uniform float uTime;
  uniform float uMotion;
  varying vec2 vLocal;
  void main() {
    float r = length(vLocal / vec2(2.9, 1.5));
    float ring = exp(-abs(r - 0.66) * 38.0) * 0.15;
    float glow = exp(-r * r * 3.5) * 0.30;
    float alpha = (ring + glow) * (0.94 + sin(uTime * uMotion * 1.2) * 0.06);
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(0.16, 0.57, 1.0, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const PARTICLE_VERTEX = `
  uniform float uTime;
  uniform float uMotion;
  attribute vec3 aSeed;
  varying float vAlpha;
  void main() {
    float t = uTime * uMotion;
    float angle = aSeed.x * 6.2831853 + t * (0.10 + aSeed.z * 0.09);
    float shell = 1.02 + aSeed.y * 0.17;
    vec3 p = vec3(cos(angle) * 1.67 * shell, sin(angle) * 2.58 * shell, aSeed.z * 0.30);
    p.y += 2.77;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp((95.0 + aSeed.y * 30.0) / max(1.0, -view.z), 1.4, 5.0);
    vAlpha = 0.42 + 0.40 * pow(sin(angle * 1.5 + aSeed.z * 7.0), 2.0);
  }
`;

const PARTICLE_FRAGMENT = `
  uniform float uAvatarFade;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - vec2(0.5));
    float alpha = (1.0 - smoothstep(0.05, 0.5, r)) * vAlpha * uAvatarFade;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(0.55, 0.88, 1.0, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function labelSprite(text, resources) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 240;
  const context = canvas.getContext('2d');
  if (!context) return null;
  // A camera-facing sprite keeps the Korean destination readable from either side.
  const background = context.createLinearGradient(0, 0, 0, 240);
  background.addColorStop(0, 'rgba(12, 30, 42, 0)');
  background.addColorStop(0.20, 'rgba(12, 30, 42, 0.86)');
  background.addColorStop(0.80, 'rgba(12, 30, 42, 0.86)');
  background.addColorStop(1, 'rgba(12, 30, 42, 0)');
  context.fillStyle = background;
  context.beginPath(); context.roundRect(128, 16, 768, 215, 28); context.fill();
  context.textAlign = 'center'; context.textBaseline = 'middle';
  context.shadowColor = '#001b29'; context.shadowBlur = 9;
  context.font = '700 42px Pretendard, "Malgun Gothic", sans-serif';
  context.fillStyle = '#91d8ea'; context.fillText('마을 이동', 512, 67, 950);
  context.font = '800 66px Pretendard, "Malgun Gothic", sans-serif';
  context.fillStyle = '#e4ffe1'; context.fillText(text, 512, 149, 940);
  context.shadowBlur = 0;
  context.fillStyle = 'rgba(130, 220, 247, .75)'; context.fillRect(376, 213, 272, 3);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  resources.add(texture);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
  resources.add(material);
  const sprite = new THREE.Sprite(material);
  sprite.name = 'travel-portal-destination';
  sprite.position.y = 6.35;
  sprite.scale.set(7.1, 1.66, 1);
  sprite.renderOrder = 8;
  return sprite;
}

/** A visual landmark only. The host retains travel, proximity and save ownership. */
export function createTravelPortal(host, { id, x = 0, z = 0, y, destination, label, preserveAvatar = false } = {}) {
  const resources = new Set();
  const own = resource => { resources.add(resource); return resource; };
  const group = new THREE.Group();
  group.name = `travel-portal:${id || destination || 'town'}`;
  group.userData.travelPortal = true;
  group.userData.destination = destination || '';
  group.position.set(x, Number.isFinite(y) ? y : host?.region === 'dawn' ? 0.29 : 0, z);
  const upright = new THREE.Group(); upright.name = 'travel-portal-upright';
  group.add(upright);
  const uniforms = { uTime: { value: 0 }, uMotion: { value: 1 }, uAvatarFade: { value: 1 } };
  const material = own(new THREE.ShaderMaterial({
    uniforms, vertexShader: PORTAL_VERTEX, fragmentShader: PORTAL_FRAGMENT,
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
  }));
  const opening = new THREE.Mesh(own(new THREE.PlaneGeometry(7.2, 8.2)), material);
  opening.name = 'travel-portal-opening'; opening.position.y = 2.77;
  opening.renderOrder = 4;
  upright.add(opening);

  const groundMaterial = own(new THREE.ShaderMaterial({
    uniforms, vertexShader: PORTAL_VERTEX, fragmentShader: GROUND_FRAGMENT,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  }));
  const ground = new THREE.Mesh(own(new THREE.PlaneGeometry(7.8, 4.5)), groundMaterial);
  ground.name = 'travel-portal-ground-light';
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.065;
  ground.renderOrder = 2;
  group.add(ground);

  const count = 32, seeds = new Float32Array(count * 3);
  for (let index = 0; index < count; index++) {
    seeds[index * 3] = (index * 0.618033989) % 1;
    seeds[index * 3 + 1] = (index * 0.381966011 + 0.13) % 1;
    seeds[index * 3 + 2] = (index * 0.754877666 + 0.27) % 1;
  }
  const particleGeometry = own(new THREE.BufferGeometry());
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  particleGeometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  const particleMaterial = own(new THREE.ShaderMaterial({
    uniforms, vertexShader: PARTICLE_VERTEX, fragmentShader: PARTICLE_FRAGMENT,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  const sparks = new THREE.Points(particleGeometry, particleMaterial);
  sparks.name = 'travel-portal-sparks'; sparks.frustumCulled = false;
  sparks.renderOrder = 5;
  upright.add(sparks);
  const title = labelSprite(String(label || destination || '다음 마을'), resources);
  if (title) group.add(title);
  const world = new THREE.Vector3();
  const cameraWorld = new THREE.Vector3();
  let elapsed = 0, disposed = false;

  function update(dt = 0, { elapsed: suppliedElapsed, reducedMotion = false, camera = host?.camera } = {}) {
    if (disposed) return;
    elapsed = Number.isFinite(suppliedElapsed) ? suppliedElapsed : elapsed + Math.min(0.1, Math.max(0, Number(dt) || 0));
    uniforms.uTime.value = elapsed;
    uniforms.uMotion.value = reducedMotion ? 0 : 1;
    if (camera?.isCamera) {
      group.getWorldPosition(world);
      camera.getWorldPosition(cameraWorld);
      // The village's southern return portal is in front of its arrival point.
      // Keep the partner visible and place its nameplate beside that doorway.
      const player = host?.player?.position;
      const nearPartner = preserveAvatar && player && Math.hypot(player.x - world.x, player.z - world.z) < 8;
      uniforms.uAvatarFade.value = nearPartner ? 0.24 : 1;
      if (title && preserveAvatar) {
        camera.updateMatrixWorld();
        const basis = camera.matrixWorld.elements;
        const compact = camera.aspect < 0.65, offset = compact ? 2.5 : 4.3;
        const width = nearPartner ? compact ? 4.2 : 5.2 : 7.1;
        title.position.set(nearPartner ? basis[0] * offset : 0, 6.35, nearPartner ? basis[2] * offset : 0);
        title.scale.set(width, width * 1.66 / 7.1, 1);
      }
      // Rotate only around Y. The portal remains an upright doorway, never a floor ring.
      upright.rotation.y = Math.atan2(cameraWorld.x - world.x, cameraWorld.z - world.z) - group.rotation.y;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    group.clear();
    for (const resource of resources) resource.dispose();
    resources.clear();
  }

  update(0);
  return { group, update, dispose };
}
