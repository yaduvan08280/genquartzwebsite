// The game's tools, modelled from primitives: a chef's knife, a 1911-style pistol, a ketchup bottle
// and the power glove. The sword, the flame gun and the rocket launcher are supplied models; each has a
// simple stand-in here that shows until its model has loaded. Steel and plastic pick up the studio reflections from the stage, which is most of the realism.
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

  { // Stand-in for the sword: three long blades on a knuckle brace. Origin is the tip of the middle blade; they run along +X.
    const steel = new THREE.MeshStandardMaterial({ color: 0xe3e7ec, roughness: 0.14, metalness: 1 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2d3036, roughness: 0.4, metalness: 0.85 });
    const hide = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.8 });
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.quadraticCurveTo(0.34, 0.058, 0.96, 0.04);   // a long, slightly curved edge
    sh.lineTo(0.96, -0.034);
    sh.quadraticCurveTo(0.4, -0.02, 0, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 });
    geo.translate(0, 0, -0.007);
    const blades = [[0.08, 0.14], [0, 0], [0.08, -0.14]].map(([x, y]) => { const m = new THREE.Mesh(geo, steel); m.position.set(x, y, 0); return m; });
    const g = new THREE.Group();
    g.add(...blades);
    g.add(box(0.12, 0.46, 0.1, dark, 1.02, 0));                                                                                           // knuckle brace
    g.add(extrude([[1.08, -0.2], [1.08, 0.2], [1.42, 0.17], [1.5, 0.1], [1.5, -0.1], [1.42, -0.17]], 0.16, hide, { bevel: 0.03 }));      // back of the hand
    g.add(tube(0.15, 0.16, 0.3, dark, 1.66));                                                                                             // wrist cuff
    const holder = new THREE.Group();
    holder.add(g);
    tools.sword = holder;
    parts.swordStandIn = g;
    parts.swordHue = { value: 0 }; // how far the supplied model's glow is turned from its own teal (radians)
  }

  { // Stand-in for the flame gun: a blowtorch. Origin is the tip of the flame; the burner runs along +X
    // and the gas can hangs below it.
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
    // The laser: an orange beam with a white-hot core, one unit long, starting at the muzzle. The game
    // stretches it to the aim point (the origin) while firing. Painted solid rather than as added
    // light, so that the orange still shows against white stone.
    const lit = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    const layer = (mesh, order) => { mesh.renderOrder = order; return mesh; }; // drawn from the outside in, so the core ends up on top
    const ball = (r, color, opacity, order) => layer(new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), lit(color, opacity)), order);
    const laser = new THREE.Group();
    laser.add(layer(tube(0.075, 0.075, 1, lit(0xff6a00, 0.3), -0.5), 1), layer(tube(0.038, 0.038, 1, lit(0xff8a1a, 0.94), -0.5), 2), layer(tube(0.014, 0.014, 1, lit(0xfff1c4, 1), -0.5), 3));
    laser.position.x = 0.36; laser.visible = false;
    const flare = new THREE.Group();                 // the glow at the muzzle
    flare.add(ball(0.1, 0xff7a10, 0.5, 4), ball(0.05, 0xfff1c4, 1, 5));
    flare.position.x = 0.36;
    const hit = new THREE.Group();                   // the hot spot where the beam meets the stone
    hit.add(ball(0.14, 0xff6a00, 0.35, 4), ball(0.075, 0xffb347, 0.9, 5), ball(0.036, 0xffffff, 1, 6));
    hit.visible = false;
    const holder = new THREE.Group();
    holder.add(g, laser, flare, hit);
    tools.flame = holder;
    Object.assign(parts, { laser, laserFlare: flare, laserHit: hit, torchStandIn: g });
  }

  { // Power glove: an armoured gauntlet with an emitter in its palm. Origin is just in front of the
    // palm; it fires along -X. The hand is turned a little towards the camera so the palm shows.
    const plate = new THREE.MeshStandardMaterial({ color: 0x3d4148, roughness: 0.3, metalness: 0.9 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.28, metalness: 1 });
    const glow = new THREE.MeshBasicMaterial({ color: 0xcdf3ff });
    const hand = new THREE.Group();
    hand.add(box(0.1, 0.36, 0.32, plate, 0.13, 0.02));                                                                  // palm
    for (const [z, h] of [[-0.12, 0.24], [-0.04, 0.29], [0.04, 0.3], [0.12, 0.26]]) hand.add(box(0.075, h, 0.065, plate, 0.15, 0.2 + h / 2, z, -0.12)); // fingers, spread open
    hand.add(box(0.07, 0.2, 0.07, plate, 0.14, -0.02, 0.2, 0.5));                                                       // thumb
    hand.add(tube(0.085, 0.085, 0.03, glow, 0.07));                                                                     // the emitter
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.016, 8, 28), trim); ring.rotation.y = Math.PI / 2; ring.position.x = 0.075; hand.add(ring);
    hand.add(tube(0.13, 0.13, 0.1, trim, 0.25, -0.02));                                                                 // wrist ring
    hand.add(tube(0.135, 0.17, 0.78, plate, 0.7, -0.02));                                                               // forearm armour
    for (const x of [0.5, 0.78, 1.04]) { const r = 0.143 + (x - 0.31) * 0.045; hand.add(tube(r, r, 0.03, trim, x, -0.02)); }
    hand.rotation.y = 0.55;
    // the blast: a bright core in a soft sleeve, one unit long; the game stretches it to reach the slab
    const beamMat = new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const beam = new THREE.Group();
    beam.add(tube(0.03, 0.03, 1, beamMat, -0.5), tube(0.075, 0.075, 1, beamMat, -0.5));
    beam.visible = false;
    const g = new THREE.Group();
    g.add(hand, beam);
    tools.glove = g;
    Object.assign(parts, { gloveBeam: beam, beamMat });
  }

  { // Rocket launcher. Origin is the muzzle; it runs along +X. This plain tube is shown until the
    // supplied model has loaded (see loadRocket), and stays if that download fails.
    const olive = new THREE.MeshStandardMaterial({ color: 0x4b5a35, roughness: 0.55, metalness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.6, metalness: 0.5 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xc9cdd3, roughness: 0.3, metalness: 0.9 });
    const launcher = new THREE.Group();
    launcher.add(tube(0.1, 0.1, 1.3, olive, 0.65));            // launch tube
    launcher.add(tube(0.125, 0.11, 0.12, dark, 0.06));         // muzzle ring
    launcher.add(tube(0.1, 0.15, 0.22, dark, 1.38));           // exhaust bell
    launcher.add(box(0.07, 0.26, 0.07, dark, 0.66, -0.2, 0, 0.15), box(0.07, 0.2, 0.07, dark, 0.4, -0.17), box(0.22, 0.08, 0.06, dark, 0.55, 0.15)); // grips and sight
    // the rocket in flight: nose, body and a streak of exhaust; the game slides it down the line of fire
    const shot = new THREE.Group();
    shot.add(tube(0.004, 0.045, 0.12, steel, 0.06), tube(0.045, 0.045, 0.22, olive, 0.23));
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.5, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb04a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    tail.rotation.z = -Math.PI / 2; tail.position.x = 0.59;   // point trailing behind
    shot.add(tail);
    shot.visible = false;
    const g = new THREE.Group();
    g.add(launcher, shot);
    tools.rocket = g;
    Object.assign(parts, { launcher, rocketShot: shot });
  }

  return { tools, parts };
}

// The revolver supplied for the game (public/models/revolver.usdz, repackaged by scripts/build-models.mjs).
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

// ---------- The other supplied models (public/models/*.usdz, repackaged by scripts/build-models.mjs) ----------
// Loads one and fits it to the convention the game uses: the business end at "nose" on the X axis,
// the body running along +X, "length" units long.
//   turn  = how to rotate the model so that it lies that way
//   axis  = how far up the model (0 bottom, 1 top) the line of fire runs
//   skip  = meshes to leave out
async function fitModel(url, { length, turn = [0, 0, 0], axis = 0.5, nose = 0, yaw = 0.2, skip } = {}) {
  const { USDLoader } = await import('three/examples/jsm/loaders/USDLoader.js');
  const model = await new USDLoader().loadAsync(url);
  const drop = [];
  model.traverse((n) => {
    if (!n.isMesh) return;
    if (skip && skip.test(n.name || n.parent?.name || '')) drop.push(n);
    else n.material.envMapIntensity = 2.2; // the stage lighting is soft; lift the reflections
  });
  drop.forEach((n) => n.removeFromParent());
  const turned = new THREE.Group();
  turned.add(model);
  turned.rotation.set(...turn);
  turned.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(turned);
  const inner = new THREE.Group();
  inner.add(turned);
  inner.position.set(-box.min.x, -(box.min.y + (box.max.y - box.min.y) * axis), -(box.min.z + box.max.z) / 2);
  const holder = new THREE.Group();
  holder.add(inner);
  holder.scale.setScalar(length / (box.max.x - box.min.x));
  holder.position.x = nose;
  holder.rotation.y = yaw; // a slight turn towards the camera so it reads as a solid object
  return holder;
}

// The sword (unlocks first). The model stands on its point with two effect rings on the ground,
// so it is laid along X and the rings are left out.
export async function loadSword(tools, parts) {
  try {
    const model = await fitModel('/models/soulsucker.usdz', { length: 1.5, turn: [0, 0, -Math.PI / 2], axis: 0.47, yaw: 0.12, skip: /vfx/i });
    // The model is self-lit: its picture and its glow are both "emissive". So the colour is changed as
    // it is drawn: the teal parts (green and blue both stronger than red) are turned round the colour
    // wheel by parts.swordHue, and the grip and bone, which are not teal, are left alone.
    model.traverse((n) => {
      if (!n.isMesh) return;
      for (const mat of [].concat(n.material)) {
        mat.onBeforeCompile = (sh) => {
          sh.uniforms.gqHue = parts.swordHue;
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float gqHue;')
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    vec3 c = totalEmissiveRadiance;
    float teal = smoothstep(0.12, 0.4, (min(c.g, c.b) - c.r) / max(max(c.g, c.b), 0.001));
    const vec3 grey = vec3(0.57735);
    float ca = cos(gqHue);
    vec3 turned = c * ca + cross(grey, c) * sin(gqHue) + grey * dot(grey, c) * (1.0 - ca);
    totalEmissiveRadiance = mix(c, max(turned, 0.0), teal);
  }`);
        };
        mat.needsUpdate = true;
      }
    });
    tools.sword.add(model);
    parts.swordStandIn.visible = false;
  } catch (err) { console.warn('Sword model did not load; using the stand-in.', err); }
}

// The flame gun. It is held well back from the aim point, so that its beam is a long one.
export async function loadFlameGun(tools, parts) {
  try {
    parts.flameGun = await fitModel('/models/flamegun.usdz', { length: 1.25, turn: [0, Math.PI / 2, 0], axis: 0.5, nose: 0.95 }); // the game sets how far back it is held
    tools.flame.add(parts.flameGun);
    parts.torchStandIn.visible = false;
  } catch (err) { console.warn('Flame gun model did not load; using the stand-in.', err); }
}

// The rocket launcher.
export async function loadRocket(tools, parts) {
  try {
    tools.rocket.add(await fitModel('/models/rocket.usdz', { length: 1.7, axis: 0.68, yaw: 0.22 }));
    parts.launcher.visible = false;
  } catch (err) { console.warn('Rocket launcher model did not load; using the stand-in.', err); }
}
