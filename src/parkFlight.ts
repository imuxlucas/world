import * as THREE from 'three';

// Both lobes share one point but pass through it on different tangents.
const crossing = new THREE.Vector3(1.32, 4.12, -.12);
const route = new THREE.CatmullRomCurve3([
  crossing,
  // Clockwise around Craft, dipping past the front of the tower.
  new THREE.Vector3(2.88, 3.92, -.77),
  new THREE.Vector3(4.19, 4.02, .04),
  new THREE.Vector3(4.65, 3.94, 1.48),
  new THREE.Vector3(4.06, 3.69, 3.04),
  new THREE.Vector3(2.49, 3.43, 3.65),
  new THREE.Vector3(.92, 3.55, 3.04),
  new THREE.Vector3(.45, 3.82, 1.54),
  crossing,
  // Counterclockwise around Link, clearing the outer gondolas.
  new THREE.Vector3(2.34, 4.18, -1.04),
  new THREE.Vector3(3.13, 3.86, -2.31),
  new THREE.Vector3(2.21, 3.91, -3.66),
  new THREE.Vector3(0, 4, -4.08),
  new THREE.Vector3(-2.23, 3.83, -3.55),
  new THREE.Vector3(-3.07, 4.18, -2.01),
  new THREE.Vector3(-2.21, 3.88, -.21),
  new THREE.Vector3(-.53, 4.21, .44),
], true);
route.arcLengthDivisions = 512;

export function createParkFlight(model: THREE.Group, link: HTMLAnchorElement) {
  const root = new THREE.Group();
  root.name = 'park-flight';
  // Blender's studio model is exported in metres, with its nose along -Z.
  model.scale.setScalar(1.46);
  model.traverse(part => {
    if (!(part instanceof THREE.Mesh)) return;
    if (part.name === 'canopy') part.material.depthWrite = false;
  });
  root.add(model);
  const rotor = model.getObjectByName('infinity-rotor')!;
  const head = model.getObjectByName('pilot-head')!;
  const forward = new THREE.Vector3(), next = new THREE.Vector3(), screen = new THREE.Vector3();
  const behind = new THREE.Vector3();
  const arc = .02;
  let time = 0, progress = .19;
  function update(dt: number, held: boolean) {
    time += dt;
    if (!held) progress = (progress + dt / 22) % 1;
    route.getPointAt(progress, root.position);
    // Span a short arc so the nose and the pilot turn smoothly through the joins.
    route.getPointAt((progress + 1 - arc) % 1, behind);
    route.getPointAt((progress + arc) % 1, forward).sub(behind).normalize();
    route.getPointAt((progress + .055) % 1, next).sub(root.position).normalize();
    root.position.y += Math.sin(time * 2.25) * .035;
    const turn = forward.z * next.x - forward.x * next.z;
    root.rotation.set(.22 + .55 * Math.asin(forward.y), Math.atan2(-forward.x, -forward.z),
      THREE.MathUtils.clamp(turn * .34, -.18, .18), 'YXZ');
    // Look into the next bend, keeping the hands on the controls.
    const glance = THREE.MathUtils.clamp(turn * 1.6, -1, 1);
    head.rotation.set(.025 * Math.sin(time * 1.7), -.23 + .18 * glance + .04 * Math.sin(time * 1.15),
      -.055 * glance, 'YXZ');
    // Original rotation cycle: 120 frames at 24 fps.
    rotor.rotation.y = 2.32 + time * Math.PI * 2 / 5;
  }
  function positionLink(camera: THREE.OrthographicCamera, width: number, height: number) {
    screen.copy(root.position).project(camera);
    const x = (screen.x + 1) * width / 2, y = (1 - screen.y) * height / 2;
    const offset = .63 * height * camera.zoom / (camera.top - camera.bottom) + 7;
    const hidden = !root.visible || x < 0 || x > width || y < 0 || y > height;
    if (link.hidden !== hidden) link.hidden = hidden;
    if (link.hidden) return;
    // Swing the label around the rotor as it approaches the top of the frame.
    const side = 1 - THREE.MathUtils.smoothstep(y - offset, 0, 72);
    const angle = side * Math.PI / 2;
    const left = THREE.MathUtils.clamp(x + (offset + 58) * Math.sin(angle), 65, width - 65);
    const bottom = Math.max(48, y + 19 - (offset + 19) * Math.cos(angle));
    link.style.transform = `translate3d(${left}px,${bottom}px,0)`;
    link.style.setProperty('--tip-x', `${THREE.MathUtils.clamp((x - left) * .55, -38, 38)}px`);
    link.style.setProperty('--tip-angle', `${angle}rad`);
  }
  return {root, update, positionLink};
}
