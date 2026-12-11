// The 3D slab used on the home page and in the game: a thin 2:1 box wearing a catalogue texture.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const SLAB = { w: 2, h: 1, t: 0.05 };

// Weak phone / data saver / reduced motion: fewer pixels, smaller textures, no smooth scroll.
export function isLite() {
  const n = navigator;
  return Boolean(
    n.connection?.saveData ||
    (n.deviceMemory && n.deviceMemory <= 3) ||
    (n.hardwareConcurrency && n.hardwareConcurrency <= 4 && matchMedia('(max-width: 900px)').matches) ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

export function createStage(canvas, { lite = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !lite, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  camera.position.z = 10;

  // Soft studio reflections so the polish reads; no HDR file to download.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(-3, 4, 7);
  const rim = new THREE.DirectionalLight(0xfff1e8, 0.45);
  rim.position.set(5, -2, 3);
  scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.2));

  const size = { w: 1, h: 1, viewH: 1, viewW: 1 };
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    size.w = w; size.h = h;
    size.viewH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    size.viewW = size.viewH * camera.aspect;
  }
  resize();

  return {
    renderer, scene, camera, size, resize,
    /** world units per CSS pixel at the z=0 plane */
    wpp: () => size.viewH / size.h,
    /** CSS pixel (relative to the canvas) -> world position on the z=0 plane */
    toWorld: (x, y, out = new THREE.Vector3()) =>
      out.set((x / size.w - 0.5) * size.viewW, (0.5 - y / size.h) * size.viewH, 0),
    render: () => renderer.render(scene, camera),
  };
}

export function createSlab({ portrait = true } = {}) {
  const group = new THREE.Group();          // pose: position, tumble, scale
  group.rotation.order = 'YXZ';
  const body = new THREE.Group();           // fixed orientation; cracks and shards attach here
  if (portrait) body.rotation.z = Math.PI / 2;
  // Two thirds of the face colour is the photo itself, one third responds to light. That keeps
  // the pattern true to the catalogue and still lets the slab shade as it turns.
  const face = new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0, emissiveIntensity: 0.72 });
  face.color.setScalar(0.3);
  face.emissive.setScalar(1);
  const edge = new THREE.MeshStandardMaterial({ color: 0xdcdcdc, roughness: 0.45, metalness: 0 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(SLAB.w, SLAB.h, SLAB.t), [edge, edge, edge, edge, face, face]);
  body.add(mesh);
  group.add(body);
  return {
    group, body, mesh, face, edge,
    setTexture(tex, baseHex) {
      face.map = tex;
      face.emissiveMap = tex;
      face.needsUpdate = true;
      if (baseHex) edge.color.set(baseHex).multiplyScalar(0.94);
    },
  };
}

// Small LRU so browsing 37 slabs does not pile 37 textures onto the GPU.
const cache = new Map();
const KEEP = 5;
const loader = new THREE.TextureLoader();

export function loadSlabTexture(id, { lite = false, renderer } = {}) {
  const url = `/slabs/${id}-${lite ? 1024 : 2048}.webp`;
  if (cache.has(url)) {
    const hit = cache.get(url);
    cache.delete(url); cache.set(url, hit);
    return hit;
  }
  const p = new Promise((resolve, reject) => {
    loader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = lite ? 4 : (renderer?.capabilities.getMaxAnisotropy() ?? 8);
      resolve(tex);
    }, undefined, reject);
  });
  cache.set(url, p);
  if (cache.size > KEEP) {
    const [oldUrl, oldP] = cache.entries().next().value;
    cache.delete(oldUrl);
    oldP.then((tex) => setTimeout(() => tex.dispose(), 1500)).catch(() => {});
  }
  return p;
}

export { THREE };
