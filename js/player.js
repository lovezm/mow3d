import * as THREE from 'three';
import { CFG } from './config.js';
import { mergeParts, part } from './geo.js';
import { angleDiff, easeOut, lerp } from './util.js';

function bodyGeo() {
  return mergeParts([
    part(new THREE.CapsuleGeometry(0.38, 0.55, 4, 10), 0x2f6fde, 0, 0.82, 0),   // 躯干
    part(new THREE.BoxGeometry(0.8, 0.12, 0.8), 0x1e4fb8, 0, 0.62, 0),          // 腰带
    part(new THREE.SphereGeometry(0.3, 12, 9), 0xf3c9a2, 0, 1.68, 0),            // 头
    part(new THREE.ConeGeometry(0.7, 0.3, 14), 0xe3b85e, 0, 1.98, 0),            // 斗笠
    part(new THREE.SphereGeometry(0.08, 6, 5), 0xb98a3a, 0, 2.15, 0),
  ]);
}

function swordGeo() {
  return mergeParts([
    part(new THREE.BoxGeometry(0.1, 0.05, 1.7), 0xeef2f7, 0, 0, 1.15),   // 剑身
    part(new THREE.BoxGeometry(0.48, 0.09, 0.1), 0xf5b83d, 0, 0, 0.28),  // 护手
    part(new THREE.BoxGeometry(0.09, 0.09, 0.36), 0x6b3f1d, 0, 0, 0.06), // 剑柄
  ]);
}

const REST = -0.95;   // 收刀时剑斜在身侧

export function createPlayer(scene) {
  const root = new THREE.Group();

  const body = new THREE.Mesh(bodyGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const pivot = new THREE.Group();
  pivot.position.y = 1.0;
  const sword = new THREE.Mesh(swordGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  pivot.add(sword);
  pivot.rotation.y = REST;

  const shGeo = new THREE.CircleGeometry(0.72, 16);
  shGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(
    shGeo,
    new THREE.MeshBasicMaterial({ color: 0x0b1a08, transparent: true, opacity: 0.32, depthWrite: false }),
  );
  shadow.position.y = 0.03;

  root.add(body, pivot, shadow);
  scene.add(root);

  const p = {
    x: 0, z: 0, vx: 0, vz: 0,
    radius: CFG.player.radius,
    face: 0,          // 朝向（绕 Y 轴，模型正面是 +Z）
    invuln: 0,
    moving: false,
    swingT: -1, swingDur: CFG.slash.sweep, swingHalf: 1,
    spinT: -1, spinDur: CFG.spin.dur,
  };

  function update(dt, ax, az, speedMul, time) {
    const sp = CFG.player.speed * speedMul;
    const k = 1 - Math.exp(-dt * 16);
    p.vx += (ax * sp - p.vx) * k;
    p.vz += (az * sp - p.vz) * k;
    p.x += p.vx * dt;
    p.z += p.vz * dt;

    p.moving = Math.hypot(p.vx, p.vz) > 0.8;
    if (p.moving && p.swingT < 0 && p.spinT < 0) {
      p.face += angleDiff(p.face, Math.atan2(p.vx, p.vz)) * (1 - Math.exp(-dt * 14));
    }
    if (p.invuln > 0) p.invuln -= dt;

    root.position.set(p.x, 0, p.z);
    root.rotation.y = p.face;
    body.position.y = p.moving ? Math.abs(Math.sin(time * 11)) * 0.1 : 0;
    body.rotation.z = p.moving ? Math.sin(time * 11) * 0.06 : 0;

    if (p.spinT >= 0) {
      p.spinT += dt / p.spinDur;
      if (p.spinT >= 1) { p.spinT = -1; pivot.rotation.y = REST; }
      else pivot.rotation.y = REST + easeOut(p.spinT) * Math.PI * 2;
    } else if (p.swingT >= 0) {
      p.swingT += dt / p.swingDur;
      if (p.swingT >= 1) p.swingT = -1;
      else pivot.rotation.y = lerp(-p.swingHalf, p.swingHalf, easeOut(p.swingT));
    } else {
      pivot.rotation.y += angleDiff(pivot.rotation.y, REST) * (1 - Math.exp(-dt * 12));
    }

    // 受击无敌期间闪烁
    const blink = p.invuln > 0 && Math.floor(time * 22) % 2 === 0;
    body.visible = !blink;
    sword.visible = !blink;
  }

  function swing(half, dur) {
    p.swingT = 0;
    p.swingHalf = half;
    p.swingDur = dur;
  }

  function spin(dur) {
    p.spinT = 0;
    p.spinDur = dur;
  }

  function faceAim(dx, dz) {
    p.face = Math.atan2(dx, dz);
  }

  // 剑的长度跟着斩击范围走，范围强化后看起来更猛
  function setSwordScale(s) {
    pivot.scale.setScalar(s);
  }

  function reset() {
    p.x = 0; p.z = 0; p.vx = 0; p.vz = 0;
    p.face = 0; p.invuln = 0; p.moving = false;
    p.swingT = -1; p.spinT = -1;
    pivot.rotation.y = REST;
    body.visible = sword.visible = true;
    root.position.set(0, 0, 0);
    root.rotation.y = 0;
  }

  return Object.assign(p, { update, swing, spin, faceAim, setSwordScale, reset });
}
