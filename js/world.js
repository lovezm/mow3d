import * as THREE from 'three';
import { CFG } from './config.js';

const FOV = 50;
const CAM_H = 19;   // 相机比玩家高多少
const CAM_B = 13;   // 相机比玩家靠后（+Z）多少
const TILE = 8;     // 地面贴图一个循环的边长
const SIZE = 320;   // 地面网格边长

function makeGroundTexture() {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = '#6aad45';
  g.fillRect(0, 0, S, S);

  // 2×2 深浅格：移动时地面有明确参照物
  g.fillStyle = 'rgba(0,0,0,0.055)';
  g.fillRect(0, 0, S / 2, S / 2);
  g.fillRect(S / 2, S / 2, S / 2, S / 2);
  g.fillStyle = 'rgba(255,255,255,0.045)';
  g.fillRect(S / 2, 0, S / 2, S / 2);
  g.fillRect(0, S / 2, S / 2, S / 2);

  // 色斑（靠边时在对侧补画，保证贴图无缝）
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 6 + Math.random() * 26;
    g.fillStyle = Math.random() < 0.5 ? 'rgba(20,60,10,0.07)' : 'rgba(200,235,130,0.07)';
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        if (x + ox + r < 0 || x + ox - r > S || y + oy + r < 0 || y + oy - r > S) continue;
        g.beginPath();
        g.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  // 草茎短线
  g.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * S, y = Math.random() * S, l = 3 + Math.random() * 7;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(30,80,20,0.3)' : 'rgba(205,240,145,0.26)';
    g.lineWidth = 1 + Math.random();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (Math.random() - 0.5) * 4, y - l);
    g.stroke();
  }

  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const sky = new THREE.Color(0x7fc466);
  scene.background = sky;
  scene.fog = new THREE.Fog(sky, CFG.world.fogNear, CFG.world.fogFar);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 220);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x35602b, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1cf, 1.8);
  sun.position.set(9, 22, 7);
  scene.add(sun);

  const tex = makeGroundTexture();
  tex.repeat.set(SIZE / TILE, SIZE / TILE);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshLambertMaterial({ map: tex }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  let rigH = CAM_H, rigB = CAM_B;

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 竖屏时视野变窄：把相机拉远，保证左右各能看到约 10 个单位
    const dist = Math.hypot(CAM_H, CAM_B);
    const halfW = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * dist * camera.aspect;
    const k = Math.min(2.4, Math.max(1, 10 / halfW));
    rigH = CAM_H * k;
    rigB = CAM_B * k;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const look = new THREE.Vector3();
  function updateCamera(x, z, trauma) {
    // 地面按贴图循环步长跟随玩家，贴图在世界坐标里保持不动
    ground.position.x = Math.round(x / TILE) * TILE;
    ground.position.z = Math.round(z / TILE) * TILE;
    const s = trauma * trauma * 0.9;
    const ox = (Math.random() * 2 - 1) * s;
    const oz = (Math.random() * 2 - 1) * s;
    camera.position.set(x + ox, rigH, z + rigB + oz);
    look.set(x + ox, 0.8, z + oz);
    camera.lookAt(look);
  }

  return { renderer, scene, camera, resize, updateCamera };
}
