import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * 境筑门窗 · 3D 样板间渲染器（纯 Three.js，无外部素材依赖）
 * 支持：推拉门 / 推拉窗（滑动开合）、平开窗（内开 / 外开 / 内开内倒）。
 * 场景中的阳台、天空、家具均为程序化生成，方便离线部署与后续替换真实场景图。
 */

const FOV = 35;
const clamp01 = (v) => Math.min(1, Math.max(0, Number(v) || 0));
const lerp = (a, b, t) => a + (b - a) * t;

function makeRng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function canvasTexture(width, height, draw, { repeat, srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.anisotropy = 8;
  return tex;
}

function createSkyTexture() {
  return canvasTexture(1536, 768, (ctx, W, H) => {
    const rng = makeRng(20261);
    const horizon = H * 0.7;
    // 黄昏天空
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#122c44');
    sky.addColorStop(0.26, '#315875');
    sky.addColorStop(0.5, '#6f8c9d');
    sky.addColorStop(0.68, '#c29f89');
    sky.addColorStop(0.84, '#e6a66d');
    sky.addColorStop(1, '#d78b55');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon);

    // 太阳与光晕
    const sunX = W * 0.66;
    const sunY = H * 0.56;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 300);
    glow.addColorStop(0, 'rgba(255,243,212,1)');
    glow.addColorStop(0.07, 'rgba(255,226,176,0.92)');
    glow.addColorStop(0.26, 'rgba(255,186,112,0.42)');
    glow.addColorStop(1, 'rgba(255,170,100,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, horizon + 40);
    ctx.beginPath();
    ctx.arc(sunX, sunY, 25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,246,222,1)';
    ctx.fill();

    // 云层
    for (let i = 0; i < 26; i += 1) {
      const cx = rng() * W;
      const cy = horizon * (0.14 + rng() * 0.52);
      const rx = 90 + rng() * 210;
      const ry = 8 + rng() * 20;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      const alpha = 0.05 + rng() * 0.11;
      const warm = cy > horizon * 0.42;
      g.addColorStop(0, warm ? `rgba(255,206,160,${alpha})` : `rgba(200,220,232,${alpha})`);
      g.addColorStop(1, warm ? 'rgba(255,206,160,0)' : 'rgba(200,220,232,0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.translate(-cx, -cy);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 远山
    const drawRidge = (baseY, amp, color, seed, roughness) => {
      const r2 = makeRng(seed);
      ctx.beginPath();
      ctx.moveTo(0, horizon + 6);
      let y = baseY;
      for (let x = 0; x <= W; x += 24) {
        y = baseY - amp * (0.5 + 0.5 * Math.sin(x / 210 + seed)) - amp * roughness * (r2() - 0.5);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, horizon + 6);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    drawRidge(horizon - 96, 74, 'rgba(83,104,122,0.5)', 7, 0.8);
    drawRidge(horizon - 56, 50, 'rgba(58,74,88,0.68)', 15, 0.7);
    drawRidge(horizon - 26, 30, 'rgba(40,52,61,0.82)', 23, 0.6);

    // 城市天际线
    const cityGradient = ctx.createLinearGradient(0, horizon - 220, 0, horizon + 10);
    cityGradient.addColorStop(0, '#2a3742');
    cityGradient.addColorStop(1, '#151e25');
    let x = -20;
    while (x < W + 20) {
      const bw = 26 + rng() * 68;
      const bh = 30 + Math.pow(rng(), 1.6) * 170;
      ctx.fillStyle = cityGradient;
      ctx.fillRect(x, horizon - bh, bw, bh + 8);
      // 楼顶线条
      if (rng() > 0.55) ctx.fillRect(x + bw * 0.45, horizon - bh - 16, 2.5, 16);
      const cols = Math.max(1, Math.floor(bw / 10));
      const rows = Math.max(1, Math.floor(bh / 12));
      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          if (rng() > 0.76) {
            ctx.fillStyle = rng() > 0.28 ? 'rgba(255,205,140,0.82)' : 'rgba(210,228,238,0.42)';
            ctx.fillRect(x + 4 + c * 10, horizon - bh + 6 + r * 12, 3.5, 4.5);
          }
        }
      }
      x += bw + 3 + rng() * 14;
    }

    // 地平线与近景
    const ground = ctx.createLinearGradient(0, horizon, 0, H);
    ground.addColorStop(0, 'rgba(36,38,40,0.96)');
    ground.addColorStop(0.16, '#252729');
    ground.addColorStop(1, '#0c100f');
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon, W, H - horizon);

    // 前景树影
    for (let i = 0; i < 28; i += 1) {
      const tx = rng() * W;
      const th = 30 + rng() * 92;
      const tw = 26 + rng() * 48;
      ctx.fillStyle = `rgba(10,17,15,${0.6 + rng() * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(tx, horizon + 8 - th * 0.25, tw / 2, th / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // 薄雾
    const haze = ctx.createLinearGradient(0, horizon - 150, 0, horizon + 40);
    haze.addColorStop(0, 'rgba(255,190,130,0)');
    haze.addColorStop(0.72, 'rgba(255,172,110,0.16)');
    haze.addColorStop(1, 'rgba(255,172,110,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizon - 150, W, 190);
  });
}

function createEnvironmentTexture() {
  return canvasTexture(1024, 512, (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#f6f1e8');
    g.addColorStop(0.4, '#d9d4cc');
    g.addColorStop(0.56, '#8d8378');
    g.addColorStop(1, '#2b2926');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // 柔光窗斑：让玻璃与金属产生真实高光
    const lights = [
      [150, 130, 190, 150, 0.95],
      [620, 100, 150, 170, 0.8],
      [850, 170, 110, 100, 0.65],
      [390, 230, 90, 60, 0.45],
    ];
    for (const [x, y, w, h, a] of lights) {
      const rg = ctx.createRadialGradient(x, y, 2, x, y, Math.max(w, h));
      rg.addColorStop(0, `rgba(255,250,240,${a})`);
      rg.addColorStop(0.45, `rgba(255,242,222,${a * 0.55})`);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - w, y - h, w * 2, h * 2);
    }
    // 暖色地平线光带
    const warm = ctx.createLinearGradient(0, H * 0.45, 0, H * 0.65);
    warm.addColorStop(0, 'rgba(255,190,130,0)');
    warm.addColorStop(0.5, 'rgba(255,196,136,0.4)');
    warm.addColorStop(1, 'rgba(255,190,130,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, H * 0.42, W, H * 0.26);
  });
}

function createWoodFloorTexture() {
  const tex = canvasTexture(
    1024,
    1024,
    (ctx, W, H) => {
      const rng = makeRng(991);
      ctx.fillStyle = '#35271e';
      ctx.fillRect(0, 0, W, H);
      const plankW = W / 7;
      for (let i = 0; i < 7; i += 1) {
        const tone = 0.82 + rng() * 0.32;
        const base = [68, 50, 38];
        ctx.fillStyle = `rgb(${Math.min(255, base[0] * tone)},${Math.min(255, base[1] * tone)},${Math.min(255, base[2] * tone)})`;
        ctx.fillRect(i * plankW, 0, plankW, H);
        // 木纹
        for (let g = 0; g < 56; g += 1) {
          const gx = i * plankW + rng() * plankW;
          const alpha = 0.025 + rng() * 0.05;
          ctx.strokeStyle = rng() > 0.5 ? `rgba(40,26,16,${alpha})` : `rgba(225,196,160,${alpha})`;
          ctx.lineWidth = 1 + rng() * 1.6;
          ctx.beginPath();
          let y0 = rng() * H * 0.25;
          ctx.moveTo(gx, y0);
          for (let s = 0; s < 6; s += 1) {
            ctx.bezierCurveTo(
              gx + (rng() - 0.5) * 14, y0 + H * 0.05,
              gx + (rng() - 0.5) * 14, y0 + H * 0.1,
              gx + (rng() - 0.5) * 8, y0 + H * 0.16,
            );
            y0 += H * 0.16;
          }
          ctx.stroke();
        }
        // 板缝
        ctx.fillStyle = 'rgba(20,13,9,0.65)';
        ctx.fillRect(i * plankW - 1, 0, 2, H);
      }
      // 横向短接缝
      for (let i = 0; i < 7; i += 1) {
        for (let k = 0; k < 3; k += 1) {
          const y = rng() * H;
          ctx.fillStyle = 'rgba(20,13,9,0.45)';
          ctx.fillRect(i * plankW, y, plankW, 1.6);
        }
      }
    },
    { repeat: [2.4, 2.4] },
  );
  return tex;
}

function createRugTexture() {
  return canvasTexture(768, 512, (ctx, W, H) => {
    ctx.fillStyle = '#75695a';
    ctx.fillRect(0, 0, W, H);
    const border = 34;
    ctx.strokeStyle = 'rgba(78,65,50,0.72)';
    ctx.lineWidth = 4;
    ctx.strokeRect(border, border, W - border * 2, H - border * 2);
    ctx.strokeStyle = 'rgba(78,65,50,0.38)';
    ctx.lineWidth = 2;
    ctx.strokeRect(border + 14, border + 14, W - (border + 14) * 2, H - (border + 14) * 2);
    // 编织纹理
    const rng = makeRng(55);
    for (let i = 0; i < 950; i += 1) {
      ctx.fillStyle = `rgba(${rng() > 0.5 ? '235,224,206' : '58,47,35'},${0.03 + rng() * 0.045})`;
      ctx.fillRect(rng() * W, rng() * H, 18 + rng() * 44, 1.5 + rng() * 2);
    }
    // 菱形暗纹
    ctx.strokeStyle = 'rgba(70,58,44,0.18)';
    ctx.lineWidth = 2;
    for (let x = 160; x < W - 100; x += 150) {
      ctx.beginPath();
      ctx.moveTo(x, H / 2);
      ctx.lineTo(x + 90, H / 2 - 100);
      ctx.lineTo(x + 180, H / 2);
      ctx.lineTo(x + 90, H / 2 + 100);
      ctx.closePath();
      ctx.stroke();
    }
  });
}

function addBox(parent, w, h, d, x, y, z, material, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  if (opts.renderOrder) mesh.renderOrder = opts.renderOrder;
  parent.add(mesh);
  return mesh;
}

function addCylinder(parent, radius, height, x, y, z, material, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, opts.segments || 18), material);
  mesh.position.set(x, y, z);
  if (opts.rotation) mesh.rotation.set(...opts.rotation);
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function disposeObject(root) {
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) mat.dispose();
    }
  });
}

function computeGoal(view, dims, aspect) {
  const { W, H, bottom } = dims;
  const cy = bottom + H / 2;
  const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const fitW = W + 1.5;
  const fitH = Math.max(H + 0.95, 2.6);
  const fitDist = Math.max(fitH / (2 * half), fitW / (2 * half * aspect), 3.6);
  let pos;
  let target;
  switch (view) {
    case 'front':
      pos = [0, cy + 0.14, fitDist * 1.02];
      target = [0, cy - 0.02, 0];
      break;
    case 'top':
      pos = [0.75, cy + fitDist * 0.58, fitDist * 0.84];
      target = [0, cy - 0.22, 0];
      break;
    case 'close':
      pos = [W * 0.18 + 0.35, cy + 0.1, Math.max(2.1, fitDist * 0.6)];
      target = [0, cy - 0.02, 0];
      break;
    case 'hero': {
      const heroTargetX = -(W * 0.25 + 0.25);
      const heroDist = fitDist * 1.13;
      pos = [heroTargetX + W * 0.15 + 0.85, cy + 0.42, heroDist];
      target = [heroTargetX, cy - 0.04, 0];
      break;
    }
    case 'angle':
    default:
      pos = [W * 0.22 + 0.85, cy + 0.48, fitDist * 0.97];
      target = [-W * 0.04, cy - 0.02, 0];
      break;
  }
  return {
    pos: new THREE.Vector3(...pos),
    target: new THREE.Vector3(...target),
  };
}

export function createShowroom({
  canvas,
  container,
  interactive = true,
  initialConfig,
  initialOpen = 0.35,
  initialView = 'angle',
  autoPlay = false,
} = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0x070d0b, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#070d0b');
  const envTexture = createEnvironmentTexture();
  envTexture.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = envTexture;
  if ('environmentIntensity' in scene) scene.environmentIntensity = 0.65;

  const camera = new THREE.PerspectiveCamera(FOV, 1.6, 0.05, 100);

  // ---------------------------------------------------------------- 固定布景
  const skyTexture = createSkyTexture();
  const skyMaterial = new THREE.MeshBasicMaterial({ map: skyTexture, toneMapped: false, depthWrite: false, fog: false });
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(54, 18.9), skyMaterial);
  skyMesh.position.set(0, 3.0, -7);
  skyMesh.renderOrder = -10;
  scene.add(skyMesh);

  const floorTexture = createWoodFloorTexture();
  floorTexture.anisotropy = maxAnisotropy;
  const rugTexture = createRugTexture();
  rugTexture.anisotropy = maxAnisotropy;
  const floorMaterial = new THREE.MeshStandardMaterial({
    map: floorTexture,
    color: 0xffffff,
    roughness: 0.5,
    metalness: 0.04,
    envMapIntensity: 0.4,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 3.2);
  floor.receiveShadow = true;
  scene.add(floor);

  // 灯光
  const hemi = new THREE.HemisphereLight(0xf1e6d6, 0x1d1a17, 0.2);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffe0ba, 2.0);
  keyLight.position.set(3.8, 6.2, 5.6);
  keyLight.target.position.set(0, 1.25, 0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(interactive ? 1024 : 2048, interactive ? 1024 : 2048);
  keyLight.shadow.camera.left = -6;
  keyLight.shadow.camera.right = 6;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -3;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 24;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight, keyLight.target);

  const skyFill = new THREE.DirectionalLight(0xffb46e, 0.5);
  skyFill.position.set(-4, 3.2, -4.5);
  skyFill.target.position.set(0, 1.2, 0);
  scene.add(skyFill, skyFill.target);

  const rim = new THREE.PointLight(0xffbe85, 2.2, 9, 2);
  rim.position.set(2.6, 2.6, 2.2);
  scene.add(rim);

  // 两盏重点照明：为绿植区与边柜区打出暖色光斑，营造展厅氛围
  const spotPlant = new THREE.SpotLight(0xffc58b, 30, 11, Math.PI / 4.8, 0.9, 1.5);
  spotPlant.position.set(-3.2, 4.2, 4.2);
  scene.add(spotPlant, spotPlant.target);
  const spotConsole = new THREE.SpotLight(0xffc58b, 20, 10, Math.PI / 4.8, 0.9, 1.5);
  spotConsole.position.set(3.6, 3.4, 4.0);
  scene.add(spotConsole, spotConsole.target);

  // ---------------------------------------------------------------- 状态
  let controls = null;
  if (interactive) {
    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = false;
    controls.minPolarAngle = 0.5;
    controls.maxPolarAngle = 1.52;
    controls.minAzimuthAngle = -0.82;
    controls.maxAzimuthAngle = 0.82;
    controls.minDistance = 2.2;
    controls.maxDistance = 14;
    controls.rotateSpeed = 0.62;
    controls.zoomSpeed = 0.75;
    controls.target.set(0, 1.3, 0);
    controls.addEventListener('start', () => {
      cameraGoal = null;
      needsRender = true;
    });
    controls.addEventListener('change', () => {
      needsRender = true;
    });
  }

  let dynamicRoot = null;
  let motionItems = [];
  let currentConfig = null;
  let currentDims = null;
  let currentView = initialView || 'angle';
  let cameraGoal = null;
  let openTarget = clamp01(initialOpen);
  let currentOpen = clamp01(initialOpen);
  let auto = Boolean(autoPlay);
  let autoPhase = 0;
  let disposed = false;
  let lastTime = 0;
  let hasBuilt = false;
  let resizeObserver = null;
  let visibleObserver = null;
  let isVisible = true;
  let needsRender = true;

  function applyCameraGoal(goal, instant = false) {
    if (!goal) return;
    if (instant) {
      camera.position.copy(goal.pos);
      if (controls) controls.target.copy(goal.target);
      camera.lookAt(goal.target);
      cameraGoal = null;
      needsRender = true;
    } else {
      cameraGoal = goal;
    }
  }

  function frameCurrent(instant = false) {
    if (!currentDims) return;
    const goal = computeGoal(currentView, currentDims, camera.aspect || 1.6);
    applyCameraGoal(goal, instant);
  }

  // ---------------------------------------------------------------- 动态构建
  function createMaterials(cfg) {
    const color = new THREE.Color(cfg.frameColor || '#3b4046');
    const hsl = { h: 0, s: 0, l: 0 };
    color.getHSL(hsl);
    const isLight = hsl.l > 0.68;
    const isWood = Boolean(cfg.frameWood) || hsl.s > 0.25 && hsl.l < 0.5 && cfg.frameColor === '#6b4d39';
    const frameMat = new THREE.MeshStandardMaterial({
      color,
      metalness: cfg.frameMetalness ?? (isWood ? 0.08 : isLight ? 0.22 : 0.62),
      roughness: cfg.frameRoughness ?? (isWood ? 0.62 : isLight ? 0.46 : 0.32),
      envMapIntensity: 1.05,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(cfg.glassColor || '#cfe3e5'),
      transparent: true,
      opacity: cfg.glassOpacity ?? 0.12,
      roughness: 0.025,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.15,
      side: THREE.DoubleSide,
      depthWrite: false,
      reflectivity: 0.45,
    });
    const glassEdgeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#8fa8a8'),
      metalness: 0.4,
      roughness: 0.3,
      transparent: true,
      opacity: 0.55,
    });
    const handleMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cfg.handleColor || '#cfcdc6'),
      metalness: 0.96,
      roughness: 0.2,
      envMapIntensity: 1.5,
    });
    const sealMat = new THREE.MeshStandardMaterial({ color: 0x161717, roughness: 0.82, metalness: 0.05 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x273732, roughness: 0.9, metalness: 0.02, envMapIntensity: 0.3 });
    const slatMat = new THREE.MeshStandardMaterial({ color: 0x5b4230, roughness: 0.58, metalness: 0.05, envMapIntensity: 0.45 });
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xffe6c4,
      emissive: 0xffb86b,
      emissiveIntensity: 2.6,
      roughness: 0.4,
      toneMapped: false,
    });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x827d75, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.4 });
    const terraceMat = new THREE.MeshStandardMaterial({ color: 0x3c3b38, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.3 });
    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xc6bdae, roughness: 0.5, metalness: 0.0 });
    const darkCeramicMat = new THREE.MeshStandardMaterial({ color: 0x2f2d2a, roughness: 0.52, metalness: 0.08 });
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x241e19, roughness: 1 });
    const leafMats = [0x3d573b, 0x4a6746, 0x324832].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, metalness: 0.0, side: THREE.DoubleSide }),
    );
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x574334, roughness: 0.85 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff1d6,
      emissive: 0xffc47d,
      emissiveIntensity: 1.4,
      roughness: 0.4,
    });
    return {
      frameMat, glassMat, glassEdgeMat, handleMat, sealMat, wallMat, slatMat, stripMat, stoneMat, terraceMat,
      ceramicMat, darkCeramicMat, soilMat, leafMats, trunkMat, lampMat,
    };
  }

  function addHandleVertical(parent, x, y, zCenter, length, mats, face = 1) {
    const z = zCenter + face * 0.058;
    addCylinder(parent, 0.011, length, x, y, z, mats.handleMat, { segments: 14 });
    addCylinder(parent, 0.008, 0.055, x, y + length * 0.33, zCenter + face * 0.031, mats.handleMat, {
      segments: 12,
      rotation: [Math.PI / 2, 0, 0],
    });
    addCylinder(parent, 0.008, 0.055, x, y - length * 0.33, zCenter + face * 0.031, mats.handleMat, {
      segments: 12,
      rotation: [Math.PI / 2, 0, 0],
    });
  }

  function addHandleHorizontal(parent, x, y, zCenter, length, mats, face = 1) {
    const z = zCenter + face * 0.058;
    addCylinder(parent, 0.011, length, x, y, z, mats.handleMat, { segments: 14, rotation: [0, 0, Math.PI / 2] });
    addCylinder(parent, 0.008, 0.055, x - length * 0.32, y, zCenter + face * 0.031, mats.handleMat, {
      segments: 12,
      rotation: [Math.PI / 2, 0, 0],
    });
    addCylinder(parent, 0.008, 0.055, x + length * 0.32, y, zCenter + face * 0.031, mats.handleMat, {
      segments: 12,
      rotation: [Math.PI / 2, 0, 0],
    });
  }

  function createSash(parent, width, height, mats, { stile = 0.042, rail = 0.048, centerZ = 0 } = {}) {
    const group = new THREE.Group();
    parent.add(group);
    group.position.z = centerZ;
    const depth = 0.052;
    addBox(group, stile, height, depth, -width / 2 + stile / 2, 0, 0, mats.frameMat);
    addBox(group, stile, height, depth, width / 2 - stile / 2, 0, 0, mats.frameMat);
    addBox(group, width - stile * 2, rail, depth, 0, height / 2 - rail / 2, 0, mats.frameMat);
    addBox(group, width - stile * 2, rail, depth, 0, -height / 2 + rail / 2, 0, mats.frameMat);
    // 玻璃
    const gw = Math.max(0.05, width - stile * 2 - 0.004);
    const gh = Math.max(0.05, height - rail * 2 - 0.004);
    const glass = addBox(group, gw, gh, 0.012, 0, 0, 0, mats.glassMat, { cast: false, receive: false, renderOrder: 5 });
    glass.renderOrder = 5;
    // 玻璃压条细线
    addBox(group, 0.012, gh, 0.02, -gw / 2 - 0.002, 0, 0, mats.sealMat, { cast: false, receive: false });
    addBox(group, 0.012, gh, 0.02, gw / 2 + 0.002, 0, 0, mats.sealMat, { cast: false, receive: false });
    addBox(group, gw, 0.012, 0.02, 0, gh / 2 + 0.002, 0, mats.sealMat, { cast: false, receive: false });
    addBox(group, gw, 0.012, 0.02, 0, -gh / 2 - 0.002, 0, mats.sealMat, { cast: false, receive: false });
    return group;
  }

  function buildWall(root, W, H, bottom, wallHeight, wallWidth, mats) {
    const shape = new THREE.Shape();
    shape.moveTo(-wallWidth / 2, 0);
    shape.lineTo(wallWidth / 2, 0);
    shape.lineTo(wallWidth / 2, wallHeight);
    shape.lineTo(-wallWidth / 2, wallHeight);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-W / 2 + 0.012, bottom + 0.008);
    hole.lineTo(W / 2 - 0.012, bottom + 0.008);
    hole.lineTo(W / 2 - 0.012, bottom + H - 0.008);
    hole.lineTo(-W / 2 + 0.012, bottom + H - 0.008);
    hole.closePath();
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false, curveSegments: 1 });
    const wall = new THREE.Mesh(geo, mats.wallMat);
    wall.position.z = -0.18;
    wall.castShadow = true;
    wall.receiveShadow = true;
    root.add(wall);
  }

  function buildDecor(root, dims, mats) {
    const { W, H, bottom } = dims;
    const cy = bottom + H / 2;

    // 阳台石材地面（从门洞向外延伸）
    addBox(root, W + 1.2, 0.02, 4.8, 0, 0.001, -2.5, mats.terraceMat, { cast: false, receive: true });

    // 窗台石
    if (dims.meta.sliding === false || dims.meta.bottom > 0) {
      addBox(root, W + 0.16, 0.04, 0.27, 0, bottom - 0.012, 0.085, mats.stoneMat, { cast: false, receive: true });
    }

    // 门洞上方的线性灯槽，勾勒空间轮廓
    addBox(root, W + 0.62, 0.018, 0.022, 0, bottom + H + 0.25, 0.011, mats.stripMat, { cast: false, receive: false });

    // 墙面木格栅（门洞左侧的一小段，作为材质点缀）
    const slatStart = -W / 2 - 1.28;
    const slatEnd = -W / 2 - 0.28;
    const slatH = Math.min(3.05, bottom + H + 0.55);
    const gap = 0.076;
    const count = Math.max(0, Math.floor((slatEnd - slatStart) / gap));
    for (let i = 0; i < count; i += 1) {
      const x = slatStart + i * gap + gap / 2;
      addBox(root, 0.042, slatH, 0.028, x, slatH / 2 + 0.04, 0.02, mats.slatMat, { cast: false, receive: true });
    }

    // 右侧壁灯
    const lampX = W / 2 + Math.max(0.95, 1.0);
    addCylinder(root, 0.11, 0.025, lampX, cy + 0.55, 0.018, mats.darkCeramicMat, { rotation: [Math.PI / 2, 0, 0], cast: false });
    addCylinder(root, 0.072, 0.014, lampX, cy + 0.55, 0.036, mats.lampMat, { rotation: [Math.PI / 2, 0, 0], cast: false });
    const glow = new THREE.PointLight(0xffc98c, 2.4, 4.2, 2);
    glow.position.set(lampX, cy + 0.55, 0.35);
    root.add(glow);

    // 绿植（左侧）
    const plant = new THREE.Group();
    plant.position.set(-W / 2 - 0.78, 0, 0.82);
    root.add(plant);
    addCylinder(plant, 0.18, 0.42, 0, 0.21, 0, mats.ceramicMat, { segments: 28 });
    addCylinder(plant, 0.155, 0.03, 0, 0.425, 0, mats.soilMat, { segments: 24, cast: false });
    addCylinder(plant, 0.022, 1.22, 0, 1.03, 0, mats.trunkMat, { segments: 10 });
    const leafRng = makeRng(37);
    for (let i = 0; i < 12; i += 1) {
      const angle = (i / 12) * Math.PI * 2 + leafRng() * 0.45;
      const elev = 0.76 + leafRng() * 0.72;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mats.leafMats[i % mats.leafMats.length]);
      leaf.scale.set(0.28, 1.06, 0.06);
      leaf.position.set(Math.cos(angle) * 0.21, elev, Math.sin(angle) * 0.21);
      leaf.rotation.z = Math.cos(angle) * 0.66;
      leaf.rotation.x = -Math.sin(angle) * 0.66;
      leaf.rotation.y = -angle;
      leaf.castShadow = true;
      plant.add(leaf);
    }

    // 边柜（右侧）与陶罐
    const con = new THREE.Group();
    con.position.set(W / 2 + 1.02, 0, 0.52);
    root.add(con);
    addBox(con, 1.15, 0.055, 0.34, 0, 0.74, 0, mats.slatMat);
    addBox(con, 1.02, 0.36, 0.3, 0, 0.53, 0, mats.darkCeramicMat);
    addBox(con, 0.035, 0.36, 0.3, -0.48, 0.15, 0, mats.darkCeramicMat);
    addBox(con, 0.035, 0.36, 0.3, 0.48, 0.15, 0, mats.darkCeramicMat);
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 0.32, 24), mats.ceramicMat);
    vase.position.set(-0.28, 0.93, 0.02);
    vase.castShadow = true;
    con.add(vase);
    const branch = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), mats.leafMats[1]);
    branch.scale.set(0.42, 1.45, 0.42);
    branch.position.set(-0.28, 1.22, 0.02);
    branch.castShadow = true;
    con.add(branch);
    addBox(con, 0.26, 0.035, 0.19, 0.26, 0.785, 0, mats.ceramicMat);
    addBox(con, 0.23, 0.03, 0.17, 0.27, 0.82, 0.005, mats.slatMat);

    // 地毯
    const rugMat = new THREE.MeshStandardMaterial({ map: rugTexture, roughness: 0.96, metalness: 0 });
    const rugW = Math.max(3.0, W * 0.68);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(rugW, 5.4), 2.05), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.006, 2.05);
    rug.receiveShadow = true;
    root.add(rug);
  }

  function buildAssembly(root, cfg, dims, mats) {
    const { W, H, bottom, meta } = dims;
    const cy = bottom + H / 2;
    const ft = 0.05; // 外框可视面（极窄系列）
    const frameDepth = 0.13;
    const innerW = W - ft * 2;
    const innerH = H - ft * 2 - 0.006;

    // 外框
    addBox(root, W, ft, frameDepth, 0, bottom + ft / 2, 0, mats.frameMat);
    addBox(root, W, ft, frameDepth, 0, bottom + H - ft / 2, 0, mats.frameMat);
    addBox(root, ft, H - ft * 2, frameDepth, -W / 2 + ft / 2, cy, 0, mats.frameMat);
    addBox(root, ft, H - ft * 2, frameDepth, W / 2 - ft / 2, cy, 0, mats.frameMat);
    // 内侧压线（层次感）
    addBox(root, W - ft * 2, 0.016, 0.026, 0, bottom + ft + 0.004, 0.07, mats.frameMat);
    addBox(root, W - ft * 2, 0.016, 0.026, 0, bottom + H - ft - 0.004, 0.07, mats.frameMat);
    addBox(root, 0.016, H - ft * 2, 0.026, -W / 2 + ft + 0.004, cy, 0.07, mats.frameMat);
    addBox(root, 0.016, H - ft * 2, 0.026, W / 2 - ft - 0.004, cy, 0.07, mats.frameMat);

    if (meta.sliding) {
      const n = cfg.panels;
      const tracks = cfg.tracks || 2;
      const panelW = innerW / n;
      const panelH = innerH - 0.006;
      const laneGap = 0.032;
      const laneZ = (lane) => (lane - (tracks - 1) / 2) * laneGap;

      // 轨道
      for (let t = 0; t < tracks; t += 1) {
        addBox(root, innerW, 0.012, 0.016, 0, bottom + ft + 0.006, laneZ(t), mats.sealMat, { cast: false });
        addBox(root, innerW, 0.008, 0.018, 0, bottom + ft + 0.014, laneZ(t), mats.handleMat, { cast: false });
      }

      for (let i = 0; i < n; i += 1) {
        const group = new THREE.Group();
        root.add(group);
        const lane = i % tracks;
        const tier = Math.floor(i / tracks);
        group.position.set(-W / 2 + ft + panelW * (i + 0.5), cy, laneZ(lane) + tier * 0.004);

        const pw = panelW + 0.022;
        const ph = panelH;
        const sash = createSash(group, pw, ph, mats, { stile: 0.042, rail: 0.048, centerZ: 0 });

        // 中挺（大扇更显稳固）
        if (pw > 1.35) {
          addBox(sash, 0.03, ph - 0.086, 0.058, 0, 0, 0, mats.frameMat);
        }

        // 计算开合目标位置
        let shift = 0;
        if (cfg.direction === 'left') {
          shift = i === 0 ? 0 : -i * panelW;
        } else if (cfg.direction === 'right') {
          shift = i === n - 1 ? 0 : (n - 1 - i) * panelW;
        } else if (cfg.direction === 'both') {
          if (n === 4) shift = i === 1 ? -panelW : i === 2 ? panelW : 0;
        }
        const closedX = group.position.x;
        const openX = closedX + shift;

        if (shift !== 0) {
          const handleSide = i < n / 2 ? 1 : -1;
          addHandleVertical(group, handleSide * (pw / 2 - 0.028), -ph * 0.02, 0, Math.min(0.9, ph * 0.42), mats, 1);
        }

        motionItems.push({ kind: 'slide', group, closedX, openX });
      }
      return;
    }

    // 平开窗
    const n = cfg.panels;
    const panelW = innerW / n;
    const sashW = panelW - 0.016;
    const sashH = innerH - 0.018;

    // 竖向中梃
    for (let k = 1; k < n; k += 1) {
      const x = -W / 2 + ft + panelW * k;
      addBox(root, 0.05, innerH, frameDepth, x, cy, 0, mats.frameMat);
    }

    const isTilt = cfg.direction === 'tilt';
    const isInner = cfg.direction === 'inner';

    for (let i = 0; i < n; i += 1) {
      const slotLeft = -W / 2 + ft + panelW * i;
      const slotCenter = slotLeft + panelW / 2;
      const hingeLeft = i === 0;
      const hingeRight = i === n - 1;
      const isFixedMiddle = !isTilt && n === 3 && i === 1;

      if (isTilt) {
        const pivot = new THREE.Group();
        pivot.position.set(slotCenter, bottom + H - ft - 0.004, 0);
        root.add(pivot);
        const sash = createSash(pivot, sashW, sashH, mats);
        sash.position.set(0, -sashH / 2, 0);
        addHandleHorizontal(sash, 0, -sashH / 2 + 0.065, 0, Math.min(0.28, sashW * 0.36), mats, 1);
        motionItems.push({ kind: 'tilt', pivot, openRot: -0.2 });
      } else if (isFixedMiddle) {
        const fixed = createSash(root, sashW, sashH, mats);
        fixed.position.set(slotCenter, cy, 0);
        addHandleVertical(fixed, sashW / 2 - 0.035, -0.02, 0, Math.min(0.42, sashH * 0.3), mats, 1);
        motionItems.push({ kind: 'fixed', group: fixed });
      } else {
        const hingeAtLeft = n === 1 ? true : hingeLeft;
        const pivot = new THREE.Group();
        const pivotX = hingeAtLeft ? slotLeft + 0.006 : slotLeft + panelW - 0.006;
        pivot.position.set(pivotX, cy, 0);
        root.add(pivot);
        const sash = createSash(pivot, sashW, sashH, mats);
        const offset = hingeAtLeft ? sashW / 2 + 0.006 : -(sashW / 2 + 0.006);
        sash.position.set(offset, 0, 0);
        // 执手位于锁闭边
        const handleX = hingeAtLeft ? sashW / 2 - 0.036 : -sashW / 2 + 0.036;
        addHandleVertical(sash, handleX, -0.02, 0, Math.min(0.44, sashH * 0.32), mats, 1);
        // 内开：合页在左 -> 绕 Y 负向；合页在右 -> 正向。外开相反。
        const sign = hingeAtLeft ? (isInner ? -1 : 1) : isInner ? 1 : -1;
        motionItems.push({ kind: 'swing', pivot, openRot: sign * 0.92 });
      }
    }
  }

  function rebuild(cfg) {
    if (!cfg) return;
    const meta =
      cfg.type === 'sliding-door'
        ? { sliding: true, bottom: 0, label: '推拉门' }
        : cfg.type === 'sliding-window'
          ? { sliding: true, bottom: 0.92, label: '推拉窗' }
          : { sliding: false, bottom: 0.92, label: '平开窗' };
    const W = Math.max(0.4, Number(cfg.width) / 1000 || 2);
    const H = Math.max(0.4, Number(cfg.height) / 1000 || 2);
    const bottom = meta.bottom;
    // 墙体做足够大，任何视角下都不会看到边缘，室内外由窗洞自然分隔
    const wallWidth = 26;
    const wallHeight = 14;

    if (dynamicRoot) {
      scene.remove(dynamicRoot);
      disposeObject(dynamicRoot);
      dynamicRoot = null;
    }
    motionItems = [];
    const root = new THREE.Group();
    scene.add(root);
    dynamicRoot = root;

    const dims = { W, H, bottom, meta, wallWidth, wallHeight };
    const mats = createMaterials(cfg);
    buildWall(root, W, H, bottom, wallHeight, wallWidth, mats);
    buildDecor(root, dims, mats);
    buildAssembly(root, cfg, dims, mats);

    // 让阳光与室内尺度随洞口变化
    keyLight.target.position.set(0, bottom + H * 0.5, 0);
    rim.position.set(W * 0.32 + 1.6, bottom + H + 0.4, 2.1);
    spotPlant.position.set(-W / 2 - 1.45, bottom + H + 1.55, 3.7);
    spotPlant.target.position.set(-W / 2 - 0.78, 0.95, 0);
    spotConsole.position.set(W / 2 + 1.5, bottom + H + 1.05, 3.7);
    spotConsole.target.position.set(W / 2 + 1.0, 1.0, 0);

    currentDims = dims;
    currentConfig = cfg;
    // 初始立即应用一次开合，避免闪动
    const applyNow = !hasBuilt;
    if (applyNow) currentOpen = openTarget;
    applyOpen(currentOpen);
    frameCurrent(!hasBuilt);
    needsRender = true;
    hasBuilt = true;
  }

  function applyOpen(value) {
    const o = clamp01(value);
    for (const item of motionItems) {
      if (item.kind === 'slide') {
        item.group.position.x = lerp(item.closedX, item.openX, o);
      } else if (item.kind === 'swing') {
        item.pivot.rotation.y = lerp(0, item.openRot, o);
      } else if (item.kind === 'tilt') {
        item.pivot.rotation.x = lerp(0, item.openRot, o);
      }
    }
  }

  // ---------------------------------------------------------------- 尺寸与循环
  function resize() {
    if (disposed) return;
    const width = Math.max(1, container.clientWidth || canvas.clientWidth || 800);
    const height = Math.max(1, container.clientHeight || canvas.clientHeight || 600);
    const pr = Math.min(window.devicePixelRatio || 1, interactive ? 2 : 1.5);
    renderer.setPixelRatio(pr);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    needsRender = true;
    if (currentDims) frameCurrent(false);
  }

  resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(container);
  resize();

  // 画布离开视口时暂停渲染，节省 GPU/CPU（尤其是移动端与低配设备）
  if (typeof IntersectionObserver !== 'undefined') {
    visibleObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = Boolean(entry?.isIntersecting);
        if (isVisible) {
          lastTime = 0;
          needsRender = true;
        }
      },
      { rootMargin: '160px 0px' },
    );
    visibleObserver.observe(container);
  }

  function animate(time) {
    if (disposed || !isVisible) return;
    const dt = Math.min(48, lastTime ? time - lastTime : 16.7);
    lastTime = time;
    if (auto) {
      autoPhase += dt / 1000;
      // 0 → 0.85 → 0 循环，带停顿感
      const cycle = (Math.sin(autoPhase * 0.72 - Math.PI / 2) + 1) / 2;
      openTarget = 0.05 + 0.8 * Math.pow(cycle, 0.85);
    }
    const speed = auto ? 0.075 : 0.14;
    if (Math.abs(currentOpen - openTarget) > 0.0008) {
      currentOpen = lerp(currentOpen, openTarget, 1 - Math.pow(1 - speed, dt / 16.7));
      applyOpen(currentOpen);
      needsRender = true;
    } else if (currentOpen !== openTarget) {
      currentOpen = openTarget;
      applyOpen(currentOpen);
      needsRender = true;
    }

    if (cameraGoal) {
      const k = 1 - Math.pow(0.0015, dt / 1000);
      camera.position.lerp(cameraGoal.pos, k);
      const t = controls ? controls.target : null;
      if (t) t.lerp(cameraGoal.target, k);
      else camera.lookAt(cameraGoal.target);
      needsRender = true;
      if (camera.position.distanceTo(cameraGoal.pos) < 0.012) {
        camera.position.copy(cameraGoal.pos);
        if (controls) controls.target.copy(cameraGoal.target);
        camera.lookAt(cameraGoal.target);
        cameraGoal = null;
      }
    }
    if (controls) controls.update();
    // 按需渲染：画面静止时不重复提交 GPU 绘制，交互更跟手、也更省电
    if (needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
  }

  renderer.setAnimationLoop(animate);

  if (initialConfig) {
    rebuild(initialConfig);
    if (initialOpen !== undefined) {
      openTarget = clamp01(initialOpen);
      currentOpen = openTarget;
      applyOpen(currentOpen);
    }
    hasBuilt = true;
    frameCurrent(true);
  }

  const api = {
    updateConfig(cfg) {
      if (!cfg || disposed) return;
      rebuild(cfg);
      // 尺寸变化后仍保持当前视角，平滑重新取景
      const goal = computeGoal(currentView, currentDims, camera.aspect || 1.6);
      applyCameraGoal(goal, !hasBuilt);
    },
    setOpen(value) {
      openTarget = clamp01(value);
    },
    setAutoPlay(value) {
      auto = Boolean(value);
      if (!auto) autoPhase = 0;
    },
    setView(view, instant = false) {
      currentView = view || 'angle';
      frameCurrent(instant);
    },
    resize,
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      if (resizeObserver) resizeObserver.disconnect();
      if (visibleObserver) visibleObserver.disconnect();
      if (controls) controls.dispose();
      if (dynamicRoot) disposeObject(dynamicRoot);
      disposeObject(scene);
      skyTexture.dispose();
      envTexture.dispose();
      floorTexture.dispose();
      rugTexture.dispose();
      floorMaterial.dispose();
      skyMaterial.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };

  return api;
}
