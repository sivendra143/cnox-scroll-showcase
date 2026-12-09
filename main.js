import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

gsap.registerPlugin(ScrollTrigger);

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const canvas = document.getElementById('cnox-canvas');
const preloader = document.getElementById('preloader');
const preloaderBar = document.getElementById('preloader-bar');
const preloaderPercent = document.getElementById('preloader-percent');
const preloaderStatus = document.getElementById('preloader-status');
const stageReadout = document.getElementById('stage-readout');
const scrollRailFill = document.getElementById('scroll-rail-fill');
const scrollPercentEl = document.getElementById('scroll-percent');
const scrollCue = document.getElementById('scroll-cue');
const partLabelsContainer = document.getElementById('part-labels');
const anatomyHeading = document.getElementById('anatomy-heading');
const anatomyCopy = document.getElementById('anatomy-copy');
const navLinks = Array.from(document.querySelectorAll('.nav-link'));

const labelElements = {
  body: document.querySelector('.part-label[data-part="body"]'),
  wheels: document.querySelector('.part-label[data-part="wheels"]'),
  glass: document.querySelector('.part-label[data-part="glass"]'),
  trim: document.querySelector('.part-label[data-part="trim"]')
};

// ---------------------------------------------------------------------------
// Three.js Scene, Camera & Renderer
// ---------------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060709);
scene.fog = new THREE.FogExp2(0x060709, 0.044);

const isMobile = () => window.innerWidth < 768;

const camera = new THREE.PerspectiveCamera(
  isMobile() ? 52 : 40,
  window.innerWidth / window.innerHeight,
  0.1,
  120
);
camera.position.set(2.2, 1.25, 5.4);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const pmremGenerator = new THREE.PMREMGenerator(renderer);
const roomEnvironment = new RoomEnvironment();
scene.environment = pmremGenerator.fromScene(roomEnvironment, 0.04).texture;
roomEnvironment.dispose();
pmremGenerator.dispose();

// ---------------------------------------------------------------------------
// Studio Lighting
// ---------------------------------------------------------------------------
const ambientLight = new THREE.AmbientLight(0x3a465e, 1.0);
scene.add(ambientLight);

const overheadKey = new THREE.DirectionalLight(0xe2ecff, 2.3);
overheadKey.position.set(2.5, 9, 4.5);
scene.add(overheadKey);

const rimLight = new THREE.DirectionalLight(0xffffff, 1.9);
rimLight.position.set(-5.5, 4.2, -6.5);
scene.add(rimLight);

const sideFill = new THREE.DirectionalLight(0x8aa4d6, 0.85);
sideFill.position.set(6, 2.2, -1);
scene.add(sideFill);

// ---------------------------------------------------------------------------
// Procedural Studio Floor & Textures
// ---------------------------------------------------------------------------
function createStudioGridTexture() {
  const texCanvas = document.createElement('canvas');
  texCanvas.width = 512;
  texCanvas.height = 512;
  const ctx = texCanvas.getContext('2d');

  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(512, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 512);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
  ctx.lineWidth = 1;
  for (let i = 128; i < 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(texCanvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(36, 36);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createRadialGlowTexture(innerColor, midColor) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 2, 128, 128, 128);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.28, midColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeamTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(225, 240, 255, 0.85)');
  grad.addColorStop(0.35, 'rgba(200, 225, 255, 0.25)');
  grad.addColorStop(1, 'rgba(180, 210, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);
  ctx.save();
  ctx.translate(128, 256);
  ctx.scale(1, 2.05);
  const grad = ctx.createRadialGradient(0, 0, 16, 0, 0, 118);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return new THREE.CanvasTexture(c);
}

const floorMaterial = new THREE.MeshStandardMaterial({
  // map removed
  color: 0x0b0c0f,
  roughness: 0.9,
  metalness: 0.0,
  envMapIntensity: 0.0
});

const studioFloor = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), floorMaterial);
studioFloor.rotation.x = -Math.PI / 2;
studioFloor.position.y = 0;
scene.add(studioFloor);

const shadowMaterial = new THREE.MeshBasicMaterial({
  map: createContactShadowTexture(),
  transparent: true,
  depthWrite: false,
  opacity: 0.88
});
const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.8), shadowMaterial);
contactShadow.rotation.x = -Math.PI / 2;
contactShadow.position.y = 0.004;
scene.add(contactShadow);

// ---------------------------------------------------------------------------
// Car Containers & Animation State
// ---------------------------------------------------------------------------
const carGroup = new THREE.Group();
const carPivot = new THREE.Group();
carGroup.add(carPivot);
scene.add(carGroup);

const state = {
  carZ: -7.2,
  carY: 0,
  cameraAngle: 0.36, // radians: 0 = front, PI/2 = right side, PI = rear, 5.5 = front-left 3/4
  cameraRadius: 5.4,
  cameraHeight: 1.25,
  lookY: 0.58,
  headlightPower: 0,
  taillightPower: 0.15,
  dismantle: 0,
  labelOpacity: 0,
  studioBrightness: 0.55
};

const smoothed = { ...state };
let prevCarZ = state.carZ;

let frontZSign = -1;
let wheelRadius = 0.35;
const wheelNodes = [];
const partTargets = {
  body: [],
  wheels: [],
  glass: [],
  trim: []
};
const labelAnchors = {
  body: null,
  wheels: null,
  glass: null,
  trim: null
};

const headlights = [];
const headlightHalos = [];
const headlightBeams = [];
const taillightHalos = [];
const emissiveLightMaterials = [];

// ---------------------------------------------------------------------------
// Load Ferrari glTF + DRACO
// ---------------------------------------------------------------------------
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

const MODEL_URL = 'https://threejs.org/examples/models/gltf/ferrari.glb';

function enhanceAndClassifyCar(gltfScene) {
  const carModel = gltfScene.children[0] || gltfScene;
  carPivot.add(carModel);

  // Measure wheels to infer forward axis & radius
  const wheelFL = carModel.getObjectByName('wheel_fl');
  const wheelFR = carModel.getObjectByName('wheel_fr');
  const wheelRL = carModel.getObjectByName('wheel_rl');
  const wheelRR = carModel.getObjectByName('wheel_rr');

  if (wheelFL && wheelRL) {
    const pFront = new THREE.Vector3();
    const pRear = new THREE.Vector3();
    wheelFL.getWorldPosition(pFront);
    wheelRL.getWorldPosition(pRear);
    frontZSign = pFront.z < pRear.z ? -1 : 1;

    const wBox = new THREE.Box3().setFromObject(wheelFL);
    const wSize = new THREE.Vector3();
    wBox.getSize(wSize);
    wheelRadius = Math.max(0.28, wSize.y * 0.5);
  }

  // Rotate carPivot so front always faces +Z toward camera
  carPivot.rotation.y = frontZSign < 0 ? Math.PI : 0;
  carPivot.updateMatrixWorld(true);

  // Ground car cleanly on y = 0 and center X/Z
  carGroup.position.set(0, 0, 0);
  carGroup.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(carPivot);
  const rawCenter = new THREE.Vector3();
  rawBox.getCenter(rawCenter);
  carModel.position.y -= rawBox.min.y;
  carPivot.position.x -= rawCenter.x;
  carPivot.position.z -= rawCenter.z;
  carPivot.updateMatrixWorld(true);

  // Bespoke C-NOX obsidian studio materials
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x262d3b,
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.85
  });

  const trimMaterial = new THREE.MeshStandardMaterial({
    color: 0xc2c9d6,
    metalness: 0.92,
    roughness: 0.2,
    envMapIntensity: 1.5
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x9eb5d1,
    metalness: 0.25,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.36,
    envMapIntensity: 2.1
  });

  ['body'].forEach((name) => {
    const obj = carModel.getObjectByName(name);
    if (obj) obj.material = bodyMaterial;
  });

  ['rim_fl', 'rim_fr', 'rim_rl', 'rim_rr', 'trim'].forEach((name) => {
    const obj = carModel.getObjectByName(name);
    if (obj) obj.material = trimMaterial;
  });

  const glassObj = carModel.getObjectByName('glass');
  if (glassObj) glassObj.material = glassMaterial;

  // Classify parts without overlapping parent/child translations
  const visited = new Set();
  const markVisited = (node) => {
    node.traverse((n) => visited.add(n));
  };

  [wheelFL, wheelFR, wheelRL, wheelRR].filter(Boolean).forEach((wheel) => {
    markVisited(wheel);
    wheelNodes.push(wheel);

    // Outward radial direction in carModel local space
    const sx = wheel.position.x >= 0 ? 1 : -1;
    const sz = wheel.position.z * frontZSign >= 0 ? 1 : -1;
    partTargets.wheels.push({
      node: wheel,
      basePos: wheel.position.clone(),
      offset: new THREE.Vector3(sx * 0.82, 0.08, sz * 0.28 * frontZSign)
    });
  });

  // Traverse remaining meshes for body, glass, trim
  carModel.traverse((node) => {
    if (visited.has(node) || !node.isMesh) return;

    // Collect any light-named materials for emissive boost
    const matName = (node.material && node.material.name) || '';
    const nodeName = node.name || '';
    if (/light|headlight|lamp/i.test(nodeName) || /light|headlight|lamp/i.test(matName)) {
      if (node.material && !Array.isArray(node.material)) {
        emissiveLightMaterials.push(node.material);
      }
    }

    const nameLower = nodeName.toLowerCase();
    if (nameLower.includes('body')) {
      partTargets.body.push({
        node,
        basePos: node.position.clone(),
        offset: new THREE.Vector3(0, 0.72, 0)
      });
    } else if (nameLower.includes('glass') || nameLower.includes('window')) {
      partTargets.glass.push({
        node,
        basePos: node.position.clone(),
        offset: new THREE.Vector3(0, 1.38, -0.24 * frontZSign)
      });
    } else {
      partTargets.trim.push({
        node,
        basePos: node.position.clone(),
        offset: new THREE.Vector3(0, -0.18, 0.42 * frontZSign)
      });
    }
    visited.add(node);
  });

  // Choose representative anchors for 3D projected labels
  labelAnchors.body =
    (partTargets.body[0] && partTargets.body[0].node) || carModel;
  labelAnchors.wheels = wheelFR || wheelFL || carModel;
  labelAnchors.glass =
    (partTargets.glass[0] && partTargets.glass[0].node) || carModel;
  labelAnchors.trim =
    carModel.getObjectByName('trim') ||
    (partTargets.trim[0] && partTargets.trim[0].node) ||
    carModel;

  // Build volumetric headlights & taillights anchored to carPivot (+Z = front)
  carGroup.position.set(0, 0, 0);
  carGroup.updateMatrixWorld(true);
  const finalBox = new THREE.Box3().setFromObject(carPivot);
  const size = new THREE.Vector3();
  finalBox.getSize(size);
  const halfW = size.x * 0.5;
  const frontZ = finalBox.max.z;
  const rearZ = finalBox.min.z;

  const xenonTex = createRadialGlowTexture(
    'rgba(255, 255, 255, 1)',
    'rgba(210, 232, 255, 0.65)'
  );
  const crimsonTex = createRadialGlowTexture(
    'rgba(255, 90, 110, 1)',
    'rgba(230, 30, 50, 0.55)'
  );
  const beamTex = createBeamTexture();

  [-1, 1].forEach((side) => {
    const hx = side * halfW * 0.68;
    const hy = size.y * 0.52;
    const hz = frontZ - 0.28;

    const spot = new THREE.SpotLight(0xeef6ff, 0, 28, Math.PI / 5.2, 0.72, 1.35);
    spot.position.set(hx, hy, hz);
    const target = new THREE.Object3D();
    target.position.set(hx * 1.05, 0.04, frontZ + 9.0);
    carPivot.add(target);
    spot.target = target;
    carPivot.add(spot);
    headlights.push(spot);

    const haloMat = new THREE.SpriteMaterial({
      map: xenonTex,
      color: 0xeaf4ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(hx, hy + 0.04, hz + 0.14);
    halo.scale.set(0.95, 0.62, 1);
    carPivot.add(halo);
    headlightHalos.push(halo);

    // Subtle volumetric cone beam
    const coneGeo = new THREE.ConeGeometry(1.35, 6.8, 24, 1, true);
    coneGeo.translate(0, -3.4, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: 0xdbeafe,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const beam = new THREE.Mesh(coneGeo, coneMat);
    beam.position.set(hx, hy + 0.02, hz + 0.12);
    beam.rotation.x = 0.09;
    carPivot.add(beam);
    headlightBeams.push(beam);

    // Taillight crimson signature
    const tailMat = new THREE.SpriteMaterial({
      map: crimsonTex,
      color: 0xff2840,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const tail = new THREE.Sprite(tailMat);
    tail.position.set(side * halfW * 0.64, size.y * 0.63, rearZ + 0.08);
    tail.scale.set(0.68, 0.42, 1);
    carPivot.add(tail);
    taillightHalos.push(tail);
  });
}

gltfLoader.load(
  MODEL_URL,
  (gltf) => {
    enhanceAndClassifyCar(gltf.scene);
    preloaderBar.style.width = '100%';
    preloaderPercent.textContent = '100%';
    preloaderStatus.textContent = 'STUDIO READY';

    setTimeout(() => {
      preloader.classList.add('is-hidden');
      setupScrollChoreography();
    }, 260);
  },
  (progress) => {
    if (progress.total > 0) {
      const pct = Math.min(99, Math.round((progress.loaded / progress.total) * 100));
      preloaderBar.style.width = `${pct}%`;
      preloaderPercent.textContent = `${pct}%`;
      preloaderStatus.textContent = 'LOADING CHASSIS';
    }
  },
  (error) => {
    console.error('Failed to load Ferrari glTF model:', error);
    preloaderStatus.textContent = 'MODEL LOAD ERROR';
  }
);

// ---------------------------------------------------------------------------
// GSAP + ScrollTrigger Master Choreography
// ---------------------------------------------------------------------------
function setupScrollChoreography() {
  const master = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '#hero',
      start: 'top top',
      endTrigger: '#specs',
      end: 'top 65%',
      scrub: 1.05,
      onUpdate: (self) => {
        updateTelemetryHUD(self.progress);
      }
    }
  });

  // STAGE 1 (0.00 -> 0.25): Dark studio, car drives forward toward camera, headlights turn on
  master
    .to(
      state,
      {
        carZ: 0.4,
        cameraAngle: 0.44,
        cameraRadius: 4.8,
        cameraHeight: 1.05,
        headlightPower: 1.0,
        studioBrightness: 0.85,
        duration: 0.25
      },
      0
    )

    // STAGE 2A (0.25 -> 0.42): Orbit smoothly to the Side Profile
    .to(
      state,
      {
        carZ: 0.0,
        cameraAngle: 1.57,
        cameraRadius: 5.55,
        cameraHeight: 1.18,
        lookY: 0.62,
        taillightPower: 0.65,
        studioBrightness: 1.0,
        duration: 0.17
      },
      0.25
    )

    // STAGE 2B (0.42 -> 0.58): Continue orbiting to Rear 3/4 & Rear
    .to(
      state,
      {
        cameraAngle: 2.95,
        cameraRadius: 5.0,
        cameraHeight: 1.32,
        taillightPower: 1.0,
        duration: 0.16
      },
      0.42
    )

    // STAGE 3A (0.58 -> 0.75): Sweep around to Elevated 3/4 & Dismantle parts with floating labels
    .to(
      state,
      {
        cameraAngle: 5.45,
        cameraRadius: 6.15,
        cameraHeight: 2.05,
        lookY: 0.92,
        carY: 0.34,
        dismantle: 1.0,
        labelOpacity: 1.0,
        headlightPower: 0.45,
        taillightPower: 0.45,
        duration: 0.17
      },
      0.58
    )

    // STAGE 3B (0.75 -> 0.81): Hold exploded view briefly while scrolling
    .to(
      state,
      {
        cameraAngle: 5.65,
        duration: 0.06
      },
      0.75
    )

    // STAGE 3C (0.81 -> 0.94): Reassemble car cleanly back together
    .to(
      state,
      {
        cameraAngle: 5.95,
        cameraRadius: 5.2,
        cameraHeight: 1.32,
        lookY: 0.62,
        carY: 0,
        dismantle: 0,
        labelOpacity: 0,
        headlightPower: 0.75,
        taillightPower: 0.35,
        duration: 0.13
      },
      0.81
    )

    // STAGE 4 (0.94 -> 1.00): Specs showcase settle
    .to(
      state,
      {
        carZ: -0.65,
        cameraAngle: 6.08,
        cameraRadius: 6.1,
        cameraHeight: 1.4,
        headlightPower: 0.35,
        duration: 0.06
      },
      0.94
    );

  // Fade out scroll cue as soon as user starts scrolling
  gsap.to(scrollCue, {
    opacity: 0,
    y: 12,
    scrollTrigger: {
      trigger: '#hero',
      start: 'top top',
      end: '20% top',
      scrub: true
    }
  });

  // Subtle card entrance reveals
  document.querySelectorAll('.editorial-card, .spec-item').forEach((el) => {
    gsap.from(el, {
      y: 26,
      opacity: 0,
      duration: 0.8,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: el,
        start: 'top 86%',
        toggleActions: 'play none none reverse'
      }
    });
  });

  // Navigation active state highlighting
  const sectionIds = ['hero', 'orbit', 'anatomy', 'specs'];
  sectionIds.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    ScrollTrigger.create({
      trigger: el,
      start: 'top 45%',
      end: 'bottom 45%',
      onToggle: (self) => {
        if (self.isActive) {
          navLinks.forEach((link) => {
            link.classList.toggle('is-active', link.dataset.section === id);
          });
        }
      }
    });
  });
}

function updateTelemetryHUD(progress) {
  const pct = Math.round(progress * 100);
  if (scrollRailFill) scrollRailFill.style.height = `${pct}%`;
  if (scrollPercentEl) scrollPercentEl.textContent = `${String(pct).padStart(2, '0')}%`;

  if (progress < 0.25) {
    stageReadout.textContent = 'STAGE 01 // DRIVE & IGNITION';
  } else if (progress < 0.58) {
    stageReadout.textContent = 'STAGE 02 // LATERAL & REAR ORBIT';
  } else if (progress < 0.81) {
    stageReadout.textContent = 'STAGE 03 // ARCHITECTURE DISMANTLE';
    if (anatomyHeading && anatomyCopy) {
      anatomyHeading.textContent = 'Modular Carbon Dismantle';
      anatomyCopy.textContent =
        'Four distinct structural assemblies—monocoque body, center-lock wheels, acoustic canopy, and titanium aero trim—separated in zero-gravity inspection.';
    }
  } else if (progress < 0.94) {
    stageReadout.textContent = 'STAGE 03 // CHASSIS REASSEMBLY';
    if (anatomyHeading && anatomyCopy) {
      anatomyHeading.textContent = 'Precision Reassembly';
      anatomyCopy.textContent =
        'Each carbon panel, suspension hub, and laminated glass section converges back onto the unified spaceframe with sub-millimeter alignment.';
    }
  } else {
    stageReadout.textContent = 'STAGE 04 // ENGINEERING SPECS';
  }
}

// Smooth anchor navigation
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener('click', (e) => {
    const targetId = anchor.getAttribute('href');
    const targetEl = document.querySelector(targetId);
    if (!targetEl) return;
    e.preventDefault();
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

// ---------------------------------------------------------------------------
// 3D-to-2D Projected Label Positioning
// ---------------------------------------------------------------------------
const projVec = new THREE.Vector3();
const anchorBox = new THREE.Box3();
const anchorCenter = new THREE.Vector3();

const labelOffsets = {
  body: new THREE.Vector3(0, 0.35, 0),
  wheels: new THREE.Vector3(0.28, 0.05, 0),
  glass: new THREE.Vector3(0, 0.16, 0),
  trim: new THREE.Vector3(0, -0.05, 0.4)
};

function updatePartLabels(opacity) {
  const prog = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const specsTop = document.getElementById('specs').getBoundingClientRect().top;
  const gate = specsTop < window.innerHeight * 0.95 || prog < 0.5 ? 0 : 1;
  const op = gate * Math.max(0, (opacity - 0.06) / 0.94);
  partLabelsContainer.style.opacity = op.toFixed(3);
  partLabelsContainer.style.visibility = op < 0.02 ? 'hidden' : 'visible';
  if (op < 0.02) return;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const padX = isMobile() ? 16 : 36;
  const padY = 84;

  Object.entries(labelElements).forEach(([key, el]) => {
    const targetObj = labelAnchors[key];
    if (!el || !targetObj) return;

    anchorBox.setFromObject(targetObj);
    anchorBox.getCenter(anchorCenter);
    anchorCenter.add(labelOffsets[key]);

    projVec.copy(anchorCenter).project(camera);
    if (projVec.z > 1) {
      el.style.opacity = '0';
      return;
    }

    const rawX = (projVec.x * 0.5 + 0.5) * vw;
    const rawY = (-projVec.y * 0.5 + 0.5) * vh;

    const cardWidth = isMobile() ? 160 : 215;
    const slot = Object.keys(labelElements).indexOf(key);
    const rowGap = isMobile() ? 74 : Math.min(96, (vh - padY - 120) / 4);
    const clampedX = padX;
    const clampedY = padY + 16 + slot * rowGap;

    el.style.opacity = '1';
    el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
  });
}

// ---------------------------------------------------------------------------
// Render Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const lerpFactor = 1 - Math.pow(0.0012, dt);

  Object.keys(state).forEach((key) => {
    smoothed[key] += (state[key] - smoothed[key]) * lerpFactor;
  });

  // Update car world position & physically synced wheel roll
  carGroup.position.z = smoothed.carZ;
  carGroup.position.y = smoothed.carY;

  const deltaZ = smoothed.carZ - prevCarZ;
  prevCarZ = smoothed.carZ;
  const wheelDeltaRot = (deltaZ / wheelRadius) * frontZSign;
  for (let i = 0; i < wheelNodes.length; i++) {
    wheelNodes[i].rotation.x += wheelDeltaRot;
  }

  // Contact shadow tracks car and softens when floating
  contactShadow.position.z = smoothed.carZ;
  shadowMaterial.opacity = THREE.MathUtils.lerp(0.88, 0.38, smoothed.dismantle);

  // Dismantle / reassemble part offsets
  const d = smoothed.dismantle;
  const easedD = d < 0.5 ? 2 * d * d : 1 - Math.pow(-2 * d + 2, 2) / 2;
  ['body', 'wheels', 'glass', 'trim'].forEach((groupName) => {
    const items = partTargets[groupName];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      item.node.position.copy(item.basePos).addScaledVector(item.offset, easedD);
    }
  });

  // Headlight & taillight intensity updates
  const hl = smoothed.headlightPower;
  for (let i = 0; i < headlights.length; i++) {
    headlights[i].intensity = hl * 14;
  }
  for (let i = 0; i < headlightHalos.length; i++) {
    headlightHalos[i].material.opacity = hl * 0.92;
    const s = 0.65 + hl * 0.45;
    headlightHalos[i].scale.set(s * 1.15, s * 0.72, 1);
  }
  for (let i = 0; i < headlightBeams.length; i++) {
    headlightBeams[i].material.opacity = hl * 0.14;
  }
  for (let i = 0; i < taillightHalos.length; i++) {
    taillightHalos[i].material.opacity = smoothed.taillightPower * 0.85;
  }
  for (let i = 0; i < emissiveLightMaterials.length; i++) {
    if ('emissiveIntensity' in emissiveLightMaterials[i]) {
      emissiveLightMaterials[i].emissiveIntensity = 0.4 + hl * 2.5;
    }
  }

  // Studio key brightness
  overheadKey.intensity = 1.4 + smoothed.studioBrightness * 1.3;
  rimLight.intensity = 1.4 + smoothed.studioBrightness * 0.8;

  // Orbit camera around carGroup
  const radiusScale = isMobile() ? 1.24 : 1.0;
  const r = smoothed.cameraRadius * radiusScale;
  const theta = smoothed.cameraAngle;

  camera.position.set(
    Math.sin(theta) * r,
    smoothed.cameraHeight,
    smoothed.carZ + Math.cos(theta) * r
  );
  const sp = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const mk = Math.min(1, sp / 0.12);
  const mobileShift = isMobile() ? 1.35 * (1 - mk) - 0.6 * mk : 0;
  camera.lookAt(isMobile() ? 0 : -0.9, mobileShift + smoothed.lookY + smoothed.carY * 0.6, smoothed.carZ);

  // Project 3D part labels
  updatePartLabels(smoothed.labelOpacity);

  renderer.render(scene, camera);
}

animate();

// ---------------------------------------------------------------------------
// Resize Handling
// ---------------------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.fov = isMobile() ? 52 : 40;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  ScrollTrigger.refresh();
});
