// The game's tools, modelled from primitives: a chef's knife, a 1911-style pistol, a ketchup bottle
// and the four unlockable ones (sledgehammer, blowtorch, drill, grenade). Steel and plastic pick up the studio reflections from the stage, which is most of the realism.
import * as THREE from 'three';

const V = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
// Flat profile -> solid with softened edges, centred on z.
function extrude(pts, depth, mat, { bevel = 0.012, hole } = {}) {
  const sh = new THREE.Shape(V(pts));
  if (hole) sh.holes.push(new THREE.Path(V(hole)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, mat);
}
const box = (w, h, d, mat, x, y, z = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.z = rz; return m; };
const rod = (r, len, mat, x, y, z = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 18), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return m; };

// A cylinder lying along X (rTip is the end nearer the origin): barrels, nozzles, shafts and bits.
const tube = (rTip, rBack, len, mat, x, y = 0, seg = 20) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rTip, rBack, len, seg), mat); m.rotation.z = Math.PI / 2; m.position.set(x, y, 0); return m; };

// Where the sledgehammer is held, measured from the middle of its striking face.
export const HAMMER_PIVOT = { x: 1.5, y: 0.22 };
export const SHAFT_COLOURS = ['#b98a4e', '#7a2d22', '#d9c7a3', '#3c5a78', '#2f2f31'];
export const HANDLE_COLOURS = ['#151515', '#6b1f24', '#8a5a34', '#1f4e5f', '#2f5d3a', '#c79a52'];

export function buildTools() {
  const tools = {}, parts = {};

  { // Chef's knife. Origin is the tip; the knife runs along +X (blade, bolster, riveted handle).
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.16, metalness: 1 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8d9198, roughness: 0.3, metalness: 0.95 });
    const handleMat = new THREE.MeshStandardMaterial({ color: HANDLE_COLOURS[0], roughness: 0.55 });
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.quadraticCurveTo(0.2, 0.062, 0.52, 0.074);   // spine sweeping up from the tip
    sh.lineTo(0.74, 0.074);
    sh.lineTo(0.74, -0.082);                         // heel
    sh.quadraticCurveTo(0.36, -0.092, 0, 0);         // belly curving back to the tip
    const bladeGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 2 });
    bladeGeo.translate(0, 0, -0.006);
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    const g = new THREE.Group();
    g.add(blade, box(0.05, 0.17, 0.05, steel, 0.765, -0.004));
    const handle = extrude([[0.79, 0.06], [1.2, 0.066], [1.25, 0.04], [1.26, -0.05], [1.21, -0.078], [0.79, -0.066]], 0.046, handleMat, { bevel: 0.014 });
    g.add(handle);
    for (const x of [0.87, 1.0, 1.13]) g.add(rod(0.016, 0.08, steel, x, -0.004));
    tools.knife = g;
    Object.assign(parts, { blade, bladeMat, handleMat });
  }

  // Muzzle flash: a hot star drawn once, shown for a frame or two per shot.
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, blending: THREE.AdditiveBlending }));
  { // 1911-style pistol, side profile. Origin is the muzzle; the gun runs along +X, grip hanging down.
    const blued = new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.3, metalness: 0.9 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x35373c, roughness: 0.36, metalness: 0.88 });
    const bright = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.22, metalness: 0.97 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.7 });
    // chequered walnut grip panels
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const cx = c.getContext('2d');
    cx.fillStyle = '#5b351f'; cx.fillRect(0, 0, 128, 128);
    cx.strokeStyle = 'rgba(20,10,5,0.55)'; cx.lineWidth = 1.4;
    for (let i = -128; i < 256; i += 7) { cx.beginPath(); cx.moveTo(i, 0); cx.lineTo(i + 128, 128); cx.stroke(); cx.beginPath(); cx.moveTo(i + 128, 0); cx.lineTo(i, 128); cx.stroke(); }
    const walnutTex = new THREE.CanvasTexture(c); walnutTex.colorSpace = THREE.SRGBColorSpace; walnutTex.wrapS = walnutTex.wrapT = THREE.RepeatWrapping; walnutTex.repeat.set(3, 3);
    const walnut = new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.62 });

    const g = new THREE.Group();
    // slide (moves back when racked) with sights, serrations, ejection port and the barrel showing through it
    const slide = new THREE.Group();
    slide.add(extrude([[0, -0.02], [0, 0.1], [0.025, 0.118], [1.05, 0.118], [1.1, 0.09], [1.1, -0.02]], 0.125, blued));
    slide.add(box(0.03, 0.035, 0.025, blued, 0.06, 0.135));                       // front sight
    slide.add(box(0.07, 0.04, 0.1, blued, 1.0, 0.135));                           // rear sight
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) slide.add(box(0.012, 0.12, 0.012, dark, 0.86 + i * 0.027, 0.045, s * 0.073, 0.18)); // rear serrations
    for (const s of [-1, 1]) slide.add(box(0.2, 0.06, 0.012, dark, 0.56, 0.075, s * 0.07));  // ejection port
    slide.add(box(0.19, 0.045, 0.1, bright, 0.56, 0.078));                        // barrel hood seen through the port
    g.add(slide);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.05, 20), bright); muzzle.rotation.z = Math.PI / 2; muzzle.position.set(0.012, 0.05, 0); g.add(muzzle);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.054, 16), dark); bore.rotation.z = Math.PI / 2; bore.position.set(0.008, 0.05, 0); g.add(bore);
    g.add(rod(0.022, 0.03, bright, 0.02, -0.035));                                // recoil spring plug
    // frame: dust cover, trigger guard, grip strap
    g.add(extrude([[0.13, -0.02], [0.13, -0.095], [0.66, -0.105], [0.7, -0.02]], 0.112, frameMat));
    g.add(extrude([[0.46, -0.1], [0.5, -0.3], [0.56, -0.345], [0.74, -0.345], [0.82, -0.1]], 0.05, frameMat, { hole: [[0.52, -0.125], [0.55, -0.285], [0.585, -0.31], [0.72, -0.31], [0.77, -0.125]] }));
    g.add(extrude([[0.7, -0.02], [1.1, -0.02], [1.16, -0.1], [1.2, -0.14], [1.34, -0.8], [1.03, -0.86], [0.84, -0.14], [0.78, -0.105]], 0.1, frameMat));
    g.add(extrude([[0.9, -0.17], [1.14, -0.17], [1.27, -0.74], [1.04, -0.785]], 0.138, walnut, { bevel: 0.008 }));  // grip panels stand proud of the frame
    for (const [x, y] of [[1.0, -0.26], [1.14, -0.66]]) g.add(rod(0.02, 0.15, bright, x, y));                            // grip screws
    g.add(box(0.035, 0.12, 0.03, bright, 0.665, -0.2, 0, 0.28));                  // trigger
    g.add(extrude([[1.08, 0.02], [1.17, 0.13], [1.21, 0.11], [1.15, 0.0]], 0.03, bright, { bevel: 0.006 })); // hammer spur
    g.add(extrude([[1.1, -0.02], [1.26, -0.05], [1.24, -0.13], [1.14, -0.1]], 0.07, frameMat));               // beavertail
    for (const s of [-1, 1]) g.add(box(0.12, 0.026, 0.012, frameMat, 0.62, -0.045, s * 0.062));                // slide stop
    g.add(box(0.34, 0.045, 0.108, frameMat, 1.19, -0.84, 0, -0.19));              // magazine base plate
    // the magazine itself, hidden inside the grip until a reload drops it
    const mag = box(0.2, 0.62, 0.07, bright, 1.13, -0.5, 0, -0.2); mag.visible = false; g.add(mag);

    const fc = document.createElement('canvas'); fc.width = fc.height = 128;
    const fg = fc.getContext('2d');
    const rg = fg.createRadialGradient(64, 64, 2, 64, 64, 62);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,224,130,0.95)'); rg.addColorStop(0.6, 'rgba(255,140,40,0.5)'); rg.addColorStop(1, 'rgba(255,100,20,0)');
    fg.fillStyle = rg; fg.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 20 : 62; fg.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
    fg.fill();
    flash.material.map = new THREE.CanvasTexture(fc); flash.position.set(-0.22, 0, 0.06); flash.visible = false;
    g.rotation.y = 0.24;
    g.position.y = -0.05;   // bring its bore onto the same line as the revolver's
    g.visible = false;      // stand-in only: shown if the revolver model cannot be downloaded
    const gun = new THREE.Group();
    gun.add(g, flash);
    tools.gun = gun;
    Object.assign(parts, { slide, mag, flash, pistol: g });
  }

  { // Ketchup: squeezy bottle. Origin is the nozzle tip; the body leans away along +Y.
    const red = new THREE.MeshStandardMaterial({ color: 0xc4121c, roughness: 0.32 });
    const cap = new THREE.MeshStandardMaterial({ color: 0xf2efe9, roughness: 0.4 });
    const lathe = (pts, mat) => new THREE.Mesh(new THREE.LatheGeometry(V(pts), 28), mat);
    const g = new THREE.Group();
    g.add(lathe([[0.012, 0], [0.022, 0.11], [0.07, 0.15], [0.078, 0.25], [0, 0.25]], cap));
    g.add(lathe([[0.078, 0.25], [0.13, 0.36], [0.152, 0.6], [0.146, 0.96], [0.12, 1.03], [0, 1.05]], red));
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.154, 0.154, 0.3, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xf6ead8, roughness: 0.6 })); label.position.y = 0.72; g.add(label);
    const tomato = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), red); tomato.scale.z = 0.25; tomato.position.set(0, 0.72, 0.15); g.add(tomato);
    tools.ketchup = g;
    parts.sauceMat = red; // recoloured when a new bottle comes in
  }

  { // Sledgehammer. Origin is the middle of the striking face, which looks down -Y; the shaft runs
    // along +X. Everything sits in a holder whose own origin is the end of the shaft, so a swing
    // turns about the hands.
    const iron = new THREE.MeshStandardMaterial({ color: 0x34373c, roughness: 0.45, metalness: 0.9 });
    const polished = new THREE.MeshStandardMaterial({ color: 0xc3c7cd, roughness: 0.2, metalness: 1 });
    const shaftMat = new THREE.MeshStandardMaterial({ color: SHAFT_COLOURS[0], roughness: 0.62 });
    const grip = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.85 });
    const head = extrude([[-0.13, 0.03], [-0.13, 0.41], [0.13, 0.41], [0.13, 0.03]], 0.24, iron, { bevel: 0.022 });
    head.add(box(0.24, 0.035, 0.22, polished, 0, 0.0175), box(0.24, 0.035, 0.22, polished, 0, 0.4225)); // the two worn faces
    const inner = new THREE.Group();
    inner.add(head, tube(0.036, 0.03, 1.5, shaftMat, 0.75, HAMMER_PIVOT.y), tube(0.043, 0.043, 0.5, grip, 1.27, HAMMER_PIVOT.y));
    inner.position.set(-HAMMER_PIVOT.x, -HAMMER_PIVOT.y, 0);
    const g = new THREE.Group();
    g.add(inner);
    tools.hammer = g;
    Object.assign(parts, { hammerHead: head, shaftMat });
  }

  { // Blowtorch. Origin is the tip of the flame; the burner runs along +X and the gas can hangs below it.
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.28, metalness: 1 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x9a9ea5, roughness: 0.3, metalness: 0.95 });
    const can = new THREE.MeshStandardMaterial({ color: 0x1f5fae, roughness: 0.35, metalness: 0.4 });
    const label = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.6 });
    const black = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.7 });
    const g = new THREE.Group();
    g.add(tube(0.058, 0.058, 0.05, brass, 0.385));          // flame guard
    g.add(tube(0.048, 0.05, 0.3, steel, 0.55));             // burner tube
    g.add(tube(0.03, 0.03, 0.32, brass, 0.84));             // gas pipe
    g.add(box(0.17, 0.15, 0.12, black, 1.0, -0.02));        // valve block
    g.add(rod(0.035, 0.22, brass, 1.0, 0.085));             // gas knob
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.56, 24), can); tank.position.set(1.0, -0.42, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 12), can); shoulder.scale.y = 0.5; shoulder.position.set(1.0, -0.14, 0);
    const foot = shoulder.clone(); foot.position.y = -0.7;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.143, 0.143, 0.2, 24, 1, true), label); band.position.set(1.0, -0.44, 0);
    g.add(tank, shoulder, foot, band);
    // the flame: two see-through cones that grow from the mouth of the burner towards the origin
    const cone = (r, len, color, opacity) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, len, 18, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.z = Math.PI / 2; m.position.x = -len / 2;
      return m;
    };
    const flame = new THREE.Group();
    flame.add(cone(0.075, 0.36, 0xff8a2a, 0.75), cone(0.045, 0.26, 0x8fd0ff, 0.95));
    flame.position.x = 0.36;
    g.add(flame);
    tools.flame = g;
    parts.flame = flame;
  }

  { // Cordless drill. Origin is the tip of the bit; the drill runs along +X with the grip hanging down.
    const yellow = new THREE.MeshStandardMaterial({ color: 0xe0a80d, roughness: 0.45 });
    const black = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.75 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xd5d9de, roughness: 0.2, metalness: 1 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3b3e44, roughness: 0.35, metalness: 0.9 });
    const g = new THREE.Group();
    const bitSpin = new THREE.Group(); // bit and chuck turn together about the X axis
    const bit = tube(0.006, 0.021, 0.34, steel, 0.17, 0, 5);
    bitSpin.add(bit, tube(0.04, 0.064, 0.14, dark, 0.41, 0, 12));
    g.add(bitSpin);
    g.add(extrude([[0.48, -0.1], [0.48, 0.1], [0.56, 0.13], [1.1, 0.13], [1.18, 0.06], [1.18, -0.1]], 0.2, yellow, { bevel: 0.02 }));     // motor housing
    g.add(extrude([[0.86, -0.1], [1.06, -0.1], [1.14, -0.62], [0.92, -0.62]], 0.15, black, { bevel: 0.02 }));                          // grip
    g.add(extrude([[0.8, -0.62], [1.22, -0.62], [1.22, -0.8], [0.8, -0.8]], 0.22, yellow, { bevel: 0.02 }));                           // battery
    g.add(box(0.05, 0.12, 0.06, black, 0.83, -0.2, 0, 0.2));                                                                          // trigger
    g.add(box(0.32, 0.03, 0.205, black, 0.86, 0.14));                                                                                 // vent strip
    tools.drill = g;
    Object.assign(parts, { bit, bitSpin });
  }

  { // Hand grenade. Origin is its middle.
    const olive = new THREE.MeshStandardMaterial({ color: 0x4a5a2c, roughness: 0.6, metalness: 0.2 });
    const groove = new THREE.MeshStandardMaterial({ color: 0x2c3619, roughness: 0.7 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xa9adb3, roughness: 0.3, metalness: 0.95 });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.LatheGeometry(V([[0, -0.2], [0.09, -0.19], [0.15, -0.1], [0.165, 0], [0.15, 0.1], [0.09, 0.18], [0.06, 0.2], [0, 0.2]]), 24), olive));
    for (const [y, r] of [[-0.1, 0.151], [0, 0.166], [0.1, 0.151]]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 28), groove); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring); }
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 16), steel); neck.position.y = 0.25; g.add(neck);
    g.add(box(0.05, 0.32, 0.06, steel, 0.11, 0.12, 0, -0.5));                                    // safety lever down the side
    const pin = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 20), steel); pin.position.set(-0.1, 0.27, 0); g.add(pin);
    tools.bomb = g;
  }

  return { tools, parts };
}

// The revolver supplied for the game (public/models/revolver.usdz, repackaged by scripts/build-revolver.mjs).
// It is fetched after the page is up; until then, and if the download fails, the stand-in pistol is used.
export async function loadRevolver(tools, parts) {
  try {
    const { USDLoader } = await import('three/examples/jsm/loaders/USDLoader.js');
    const model = await new USDLoader().loadAsync('/models/revolver.usdz');
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);

    // The cylinder, its rounds and the ejector share one axis (the model's Z, through its origin),
    // so they go into one group that can turn a chamber per shot.
    const drum = new THREE.Group();
    const turning = [];
    model.traverse((n) => {
      if (!n.isMesh) return;
      n.material.envMapIntensity = 2.6; // the stage lighting is soft; lift the reflections so the dark metal reads
      if (/^(Cylinder_Revolver|Bullet|Case|Ratchet)/.test(n.name || n.parent?.name || '')) turning.push(n);
    });
    model.add(drum);
    turning.forEach((n) => drum.attach(n));

    // The model aims down -Z. Turn it to run along +X with the muzzle at the origin, like the other tools.
    const inner = new THREE.Group();
    inner.add(model);
    inner.rotation.y = Math.PI / 2;
    inner.position.set(-box.min.z, -0.012, 0);
    const holder = new THREE.Group();
    holder.add(inner);
    holder.scale.setScalar(1.15 / (box.max.z - box.min.z));
    holder.rotation.y = 0.26; // a slight turn towards the camera so it reads as a solid object
    tools.gun.add(holder);
    Object.assign(parts, { drum, revolver: holder });
  } catch (err) {
    console.warn('Revolver model did not load; using the stand-in pistol.', err);
    parts.pistol.visible = true;
  }
}
