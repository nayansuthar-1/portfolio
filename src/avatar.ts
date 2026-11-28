import * as THREE from 'three';
import faceData from './avatar-landmarks.json';
import portraitData from './avatar-portrait-landmarks.json';
import './avatar.css';

const stage = document.querySelector<HTMLElement>('#avatar-stage')!;
const caption = document.querySelector<HTMLElement>('#avatar-caption')!;
const greetButton = document.querySelector<HTMLButtonElement>('#greet')!;
const resetButton = document.querySelector<HTMLButtonElement>('#reset')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
camera.position.set(0, 0.38, 7.4);
camera.lookAt(0, 0.34, 0);
scene.add(new THREE.AmbientLight(0xffffff, 1.5));
const key = new THREE.DirectionalLight(0xffe4d5, 2.6);
key.position.set(-3, 4, 6);
scene.add(key);
const rim = new THREE.DirectionalLight(0xf4936f, 1.9);
rim.position.set(3, 1, -3);
scene.add(rim);

const head = new THREE.Group();
scene.add(head);
const skin = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 1 });
const hair = new THREE.MeshStandardMaterial({ color: '#050505', roughness: 1 });

function ellipsoid(material: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
  const object = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 32), material);
  object.position.set(x, y, z);
  object.scale.set(sx, sy, sz);
  head.add(object);
  return object;
}

// The rear shell supplies volume. The measured face surface in front comes
// from the user's photo, so this remains a head rather than a flat billboard.
ellipsoid(skin, 0, 0.23, -1.03, 1.04, 1.6, 0.78);
ellipsoid(hair, 0, 1.56, -0.73, 1.17, 1.08, 0.91);
ellipsoid(hair, -0.69, 1.02, -0.68, 0.5, 0.46, 0.59);
ellipsoid(hair, 0.73, 1.04, -0.7, 0.48, 0.48, 0.57);

const landmarks = faceData.landmarks;
const geometry = new THREE.BufferGeometry();
const vertices = new Float32Array(landmarks.length * 3);
const uvs = new Float32Array(landmarks.length * 2);
for (let i = 0; i < landmarks.length; i++) {
  const point = landmarks[i];
  vertices[i * 3] = (point.x - 0.5) * faceData.imageWidth / 225;
  vertices[i * 3 + 1] = (0.6 - point.y) * faceData.imageHeight / 225;
  vertices[i * 3 + 2] = -point.z * faceData.imageWidth / 330 + 0.18;
  uvs[i * 2] = portraitData.landmarks[i].x;
  uvs[i * 2 + 1] = 1 - portraitData.landmarks[i].y;
}
geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
const indices: number[] = [];
for (let i = 0; i + 2 < faceData.connections.length; i += 3) {
  indices.push(faceData.connections[i].start, faceData.connections[i].end, faceData.connections[i + 1].end);
}
// MediaPipe's tessellation intentionally leaves the eyes open. Close those
// openings with the eye pixels from the same photograph.
for (const [center, edge] of [
  [468, [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]],
  [473, [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]],
] as const) {
  for (let i = 0; i < edge.length; i++) indices.push(center, edge[i], edge[(i + 1) % edge.length]);
}
geometry.setIndex(indices);
geometry.computeVertexNormals();

const texture = new THREE.TextureLoader().load('/assets/nayan-bw-cutout.png', () => render());
texture.colorSpace = THREE.SRGBColorSpace;
texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
const face = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
face.renderOrder = 2;
head.add(face);

// Project the original hair pixels onto a gently curved forehead surface.
// Bright wall pixels are discarded in the material; the source photo stays
// untouched and no background rectangle is visible around the hair.
const hairRows = 24;
const hairColumns = 36;
const hairVertices: number[] = [];
const hairUvs: number[] = [];
const hairIndices: number[] = [];
for (let row = 0; row <= hairRows; row++) {
  const v = row / hairRows;
  const imageY = 0.5 - v * 0.24;
  for (let column = 0; column <= hairColumns; column++) {
    const u = column / hairColumns;
    const imageX = 0.13 + u * 0.74;
    const x = (imageX - 0.5) * faceData.imageWidth / 225;
    const y = (0.6 - imageY) * faceData.imageHeight / 225;
    const z = 0.29 - Math.pow(Math.abs(u - 0.5) * 2, 1.4) * 0.48;
    hairVertices.push(x, y, z);
    hairUvs.push(0.3 + u * 0.37, 1 - (0.45 - v * 0.32));
    if (row < hairRows && column < hairColumns) {
      const a = row * (hairColumns + 1) + column;
      hairIndices.push(a, a + 1, a + hairColumns + 1, a + 1, a + hairColumns + 2, a + hairColumns + 1);
    }
  }
}
const hairGeometry = new THREE.BufferGeometry();
hairGeometry.setAttribute('position', new THREE.Float32BufferAttribute(hairVertices, 3));
hairGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(hairUvs, 2));
hairGeometry.setIndex(hairIndices);
const projectedHair = new THREE.Mesh(hairGeometry, new THREE.ShaderMaterial({
  uniforms: { portrait: { value: texture } },
  vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader: `uniform sampler2D portrait; varying vec2 vUv; void main(){vec4 pixel=texture2D(portrait,vUv); float light=dot(pixel.rgb,vec3(0.299,0.587,0.114)); if(pixel.a<0.15||light>0.45) discard; gl_FragColor=vec4(pixel.rgb,1.0);}`,
  side: THREE.DoubleSide,
}));
projectedHair.renderOrder = 3;
head.add(projectedHair);

let targetRotation = 0;
let greetingUntil = 0;
let dragStartX = 0;
let dragStartRotation = 0;
let dragging = false;
let moved = false;

function resize() {
  const { width, height } = stage.getBoundingClientRect();
  camera.aspect = width / height;
  camera.position.z = width < 500 ? 8.4 : 7.4;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  render();
}
new ResizeObserver(resize).observe(stage);

function render() {
  renderer.render(scene, camera);
}

function greet() {
  greetingUntil = performance.now() + 1150;
  caption.textContent = "Hello, I'm Nayan!";
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance("Hello, I'm Nayan!");
    utterance.rate = 0.95;
    speechSynthesis.speak(utterance);
  }
}
greetButton.addEventListener('click', greet);
resetButton.addEventListener('click', () => {
  targetRotation = 0;
  caption.textContent = 'Facing forward';
});

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  moved = false;
  dragStartX = event.clientX;
  dragStartRotation = targetRotation;
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const distance = event.clientX - dragStartX;
  if (Math.abs(distance) > 5) moved = true;
  targetRotation = THREE.MathUtils.clamp(dragStartRotation + distance * 0.004, -0.8, 0.8);
});
stage.addEventListener('pointerup', () => {
  if (!dragging) return;
  dragging = false;
  if (!moved) greet();
});
stage.addEventListener('pointercancel', () => { dragging = false; });

function animate(now: number) {
  head.rotation.y += (targetRotation - head.rotation.y) * (reducedMotion ? 1 : 0.11);
  const greeting = Math.max(0, 1 - Math.abs(now - (greetingUntil - 575)) / 575);
  head.rotation.x = reducedMotion ? 0 : Math.sin(now * 0.014) * greeting * 0.11;
  head.position.y = reducedMotion ? 0 : Math.sin(now * 0.0012) * 0.025;
  render();
  requestAnimationFrame(animate);
}
resize();
requestAnimationFrame(animate);
