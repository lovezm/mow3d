import { CFG, difficulty, xpNeed } from './config.js';
import { TAU, rand } from './util.js';
import { createWorld } from './world.js';
import { createGrass } from './grass.js';
import { createEnemies } from './enemies.js';
import { createGems } from './gems.js';
import { createFx } from './fx.js';
import { createPlayer } from './player.js';
import { createInput } from './input.js';
import { createUI } from './ui.js';
import { createAudio } from './audio.js';
import { UPGRADES, pickUpgrades } from './upgrades.js';

function fatal(msg) {
  const d = document.createElement('div');
  d.className = 'overlay';
  const p = document.createElement('div');
  p.className = 'panel panel-sm';
  const h = document.createElement('h2');
  h.className = 'h2';
  h.textContent = '无法启动';
  const t = document.createElement('p');
  t.textContent = msg;
  p.append(h, t);
  d.append(p);
  document.body.appendChild(d);
}

let world;
try {
  world = createWorld(document.getElementById('game'));
} catch (err) {
  fatal('这台设备或浏览器没能启用 WebGL，游戏跑不起来。换一个浏览器再试试。');
  throw err;
}

const grass = createGrass(world.scene);
const enemies = createEnemies(world.scene);
const gems = createGems(world.scene);
const fx = createFx(world.scene, world.camera, document.getElementById('dmg-layer'));
const player = createPlayer(world.scene);
const input = createInput();
const ui = createUI();
const audio = createAudio();

// ---------- 最佳纪录 ----------
const BEST_KEY = 'mow3d.best.v1';
function loadBest() {
  try {
    const b = JSON.parse(localStorage.getItem(BEST_KEY));
    if (b && typeof b.time === 'number') return { time: b.time, kills: b.kills | 0, level: b.level | 0 };
  } catch { /* 隐私模式或数据损坏：用默认值 */ }
  return { time: 0, kills: 0, level: 1 };
}
function saveBest(b) {
  try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch { /* 存不了就算了 */ }
}
let best = loadBest();

// ---------- 对局状态 ----------
const game = {
  state: 'menu',        // menu | playing | levelup | paused | over
  time: 0, kills: 0, level: 1, xp: 0, need: xpNeed(1),
  hp: CFG.player.maxHp, maxHp: CFG.player.maxHp,
  dmgMul: 1, intervalMul: 1, rangeMul: 1, speedMul: 1, pickupMul: 1,
  spinCdMul: 1, spinDmgMul: 1, crit: CFG.slash.critChance, regen: 0,
  slashTimer: 0, spinTimer: 0, spawnAcc: 0, nextElite: CFG.enemy.eliteEvery,
  pendingLevels: 0, levels: {}, options: [],
  camX: 0, camZ: 0,
  autoPick: false,      // 调试：升级时自动选第一项
  god: false,           // 调试：无敌
};

// 共享的伤害结果对象，避免每次命中都分配内存
const roll = { dmg: 0, crit: false };
function rollSlash(base) {
  roll.crit = Math.random() < game.crit;
  roll.dmg = base * game.dmgMul * (roll.crit ? CFG.slash.critMult : 1);
  return roll;
}
function rollSpin(base) {
  roll.crit = false;
  roll.dmg = base * game.dmgMul * game.spinDmgMul;
  return roll;
}

function spawnOne(D, minR = CFG.enemy.spawnMinR, maxR = CFG.enemy.spawnMaxR) {
  if (enemies.count >= CFG.enemy.max) return;
  const t = game.time;
  const wRunner = t > 15 ? Math.min(0.42, 0.12 + (t - 15) / 150) : 0;
  const wTank = t > 50 ? Math.min(0.2, 0.05 + (t - 50) / 600) : 0;
  const r = Math.random();
  const type = r < wTank ? 2 : r < wTank + wRunner ? 1 : 0;
  const a = Math.random() * TAU, rad = rand(minR, maxR);
  enemies.spawn(type, player.x + Math.sin(a) * rad, player.z + Math.cos(a) * rad, D.hpMul, D.dmgMul);
}

function spawnElite(D) {
  const a = Math.random() * TAU, rad = CFG.enemy.spawnMaxR;
  if (enemies.spawn(3, player.x + Math.sin(a) * rad, player.z + Math.cos(a) * rad, D.hpMul, D.dmgMul)) {
    ui.banner('精英怪出现！');
  }
}

function resetGame() {
  game.time = 0; game.kills = 0; game.level = 1; game.xp = 0; game.need = xpNeed(1);
  game.maxHp = CFG.player.maxHp; game.hp = game.maxHp;
  game.dmgMul = 1; game.intervalMul = 1; game.rangeMul = 1; game.speedMul = 1; game.pickupMul = 1;
  game.spinCdMul = 1; game.spinDmgMul = 1; game.crit = CFG.slash.critChance; game.regen = 0;
  game.slashTimer = 0.4; game.spinTimer = 0; game.spawnAcc = 0; game.nextElite = CFG.enemy.eliteEvery;
  game.pendingLevels = 0; game.levels = {}; game.options = [];
  game.camX = 0; game.camZ = 0;
  enemies.clear();
  gems.clear();
  fx.clear();
  grass.reset();
  player.reset();
  player.setSwordScale(0.36 * CFG.slash.range);
  // 开局先撒几只怪，落地就能开割
  for (let i = 0; i < 6; i++) spawnOne(difficulty(0), 13, 17);
}

function startGame() {
  audio.unlock();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  resetGame();
  game.state = 'playing';
  ui.resetCache();
  ui.show(null);
  ui.hud(true);
  ui.banner('开割！');
  input.takeSpin();
  last = performance.now();
  updateHud();
}

function onHit(dmg, crit, x, z) {
  fx.number(x, 1.3, z, String(Math.round(dmg)), crit);
}

function onKill(typeIdx, x, z) {
  const T = CFG.enemy.types[typeIdx];
  game.kills++;
  if (typeIdx === 3) fx.burst(x, 0.8, z, T.color, 40, 9);
  else fx.burst(x, 0.6, z, T.color, 8 + typeIdx * 4, 6);
  gems.spawn(x, z, T.xp);
  audio.kill();
}

function doSlash() {
  const range = CFG.slash.range * game.rangeMul;
  const half = CFG.slash.arc / 2;
  let dx = Math.sin(player.face), dz = Math.cos(player.face);
  // 自动瞄准最近的怪；附近没怪就朝当前朝向挥
  const near = enemies.nearest(player.x, player.z, range * 1.6);
  if (near) {
    const d = Math.hypot(near.x - player.x, near.z - player.z) || 1;
    dx = (near.x - player.x) / d;
    dz = (near.z - player.z) / d;
  }
  player.faceAim(dx, dz);

  const hits = enemies.hitArc(
    player.x, player.z, range, dx, dz, Math.cos(half),
    () => rollSlash(CFG.slash.damage), CFG.slash.knockback, onHit, onKill,
  );
  fx.slash(player.x, player.z, dx, dz, range, half, 0xfff3b0, CFG.slash.sweep + 0.08);
  player.swing(half, CFG.slash.sweep);
  grass.mow(player.x, player.z, range * 0.85);
  audio.slash();
  if (hits > 0) {
    audio.hit();
    fx.shake(Math.min(0.14, 0.03 + hits * 0.012));
  }
}

function doSpin() {
  const range = CFG.spin.range * game.rangeMul;
  game.spinTimer = CFG.spin.cooldown * game.spinCdMul;
  const hits = enemies.hitArc(
    player.x, player.z, range, 0, 0, -2,
    () => rollSpin(CFG.spin.damage), CFG.spin.knockback, onHit, onKill,
  );
  fx.slash(player.x, player.z, 0, 1, range, Math.PI, 0x9be7ff, CFG.spin.dur);
  player.spin(CFG.spin.dur);
  grass.mow(player.x, player.z, range);
  audio.spin();
  fx.shake(hits > 0 ? 0.28 : 0.12);
}

function hurtPlayer(dmg) {
  if (game.god || game.state !== 'playing' || player.invuln > 0) return;
  game.hp -= dmg;
  player.invuln = CFG.player.iframes;
  fx.shake(0.35);
  audio.hurt();
  ui.hurtFlash();
  if (game.hp <= 0) gameOver();
}

function openLevelUp() {
  const options = pickUpgrades(game.levels, 3);
  if (!options.length) {
    game.pendingLevels = 0;   // 所有强化都满级了
    return;
  }
  game.options = options;
  game.state = 'levelup';
  audio.levelUp();
  ui.levelUp(options, game.levels, pick);
  if (game.autoPick) pick(options[0]);
}

function pick(u) {
  if (game.state !== 'levelup') return;
  game.levels[u.id] = (game.levels[u.id] || 0) + 1;
  u.apply(game);
  player.setSwordScale(0.36 * CFG.slash.range * game.rangeMul);
  game.pendingLevels = Math.max(0, game.pendingLevels - 1);
  game.hp = Math.min(game.maxHp, game.hp + game.maxHp * 0.1);   // 升级回一成血
  if (game.pendingLevels > 0) {
    openLevelUp();
    return;
  }
  ui.show(null);
  game.state = 'playing';
  player.invuln = Math.max(player.invuln, 0.8);   // 选完给一点缓冲
  updateHud();
}

function pause() {
  if (game.state !== 'playing') return;
  game.state = 'paused';
  ui.pause();
}

function resume() {
  if (game.state !== 'paused') return;
  game.state = 'playing';
  ui.show(null);
  last = performance.now();
}

function gameOver() {
  game.state = 'over';
  game.hp = 0;
  audio.gameOver();
  const isNew = game.time > best.time;
  if (isNew) {
    best = { time: game.time, kills: game.kills, level: game.level };
    saveBest(best);
  }
  updateHud();
  ui.gameOver({ time: game.time, kills: game.kills, level: game.level }, best, isNew);
}

function toggleMute() {
  audio.setMuted(!audio.muted);
  ui.setMuted(audio.muted);
}

function updateHud() {
  ui.setHp(game.hp, game.maxHp);
  ui.setXp(game.xp, game.need, game.level);
  ui.setTime(game.time);
  ui.setKills(game.kills);
  ui.setSpin(game.spinTimer / (CFG.spin.cooldown * game.spinCdMul));
}

// ---------- 一帧 ----------
function step(dt) {
  game.time += dt;
  const D = difficulty(game.time);

  const ax = input.axis();
  player.update(dt, ax.x, ax.z, game.speedMul, game.time);
  const camK = 1 - Math.exp(-dt * 9);
  game.camX += (player.x - game.camX) * camK;
  game.camZ += (player.z - game.camZ) * camK;

  game.slashTimer -= dt;
  if (game.slashTimer <= 0) {
    game.slashTimer = CFG.slash.interval * game.intervalMul;
    doSlash();
  }

  if (game.spinTimer > 0) game.spinTimer = Math.max(0, game.spinTimer - dt);
  if (input.takeSpin() && game.spinTimer <= 0) doSpin();

  game.spawnAcc += D.spawnPerSec * dt;
  while (game.spawnAcc >= 1) {
    game.spawnAcc -= 1;
    spawnOne(D);
  }
  if (game.time >= game.nextElite) {
    game.nextElite += CFG.enemy.eliteEvery;
    spawnElite(D);
  }

  enemies.update(dt, player, game.time, hurtPlayer);
  if (game.state !== 'playing') return;   // 这一步里被打死了

  gems.update(dt, player.x, player.z, game.time, CFG.player.pickupRadius * game.pickupMul, (v) => {
    game.xp += v;
    audio.gem();
  });

  if (game.regen > 0) game.hp = Math.min(game.maxHp, game.hp + game.regen * dt);

  while (game.xp >= game.need) {
    game.xp -= game.need;
    game.level++;
    game.need = xpNeed(game.level);
    game.pendingLevels++;
  }
  if (game.pendingLevels > 0) {
    openLevelUp();
    if (game.state !== 'playing') return;
  }

  fx.update(dt);
  updateHud();
}

let last = performance.now();
let visualTime = 0;
const perf = { fps: 60, acc: 0, frames: 0 };
const showFps = new URLSearchParams(location.search).has('fps');
if (showFps) ui.el.fps.hidden = false;

function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  last = now;
  const dt = Math.min(0.05, Math.max(0, raw));

  if (game.state === 'playing') step(dt);
  else if (game.state === 'over' || game.state === 'menu') fx.update(dt);

  // 暂停和选强化时画面定格
  const frozen = game.state === 'paused' || game.state === 'levelup';
  if (!frozen) visualTime += dt;
  grass.update(frozen ? 0 : dt, player.x, player.z, visualTime);

  world.updateCamera(game.camX, game.camZ, fx.trauma);
  world.renderer.render(world.scene, world.camera);

  perf.acc += raw;
  perf.frames++;
  if (perf.acc >= 0.5) {
    perf.fps = perf.frames / perf.acc;
    if (showFps) ui.setFps(`${perf.fps.toFixed(0)} fps · ${enemies.count} 怪 · ${gems.count} 宝石`);
    perf.acc = 0;
    perf.frames = 0;
  }
}

// ---------- 事件 ----------
input.on((code) => {
  audio.unlock();
  if (code === 'KeyM') {
    toggleMute();
    return;
  }
  switch (game.state) {
    case 'menu':
      if (code === 'Enter' || code === 'Space') startGame();
      break;
    case 'playing':
      if (code === 'KeyP' || code === 'Escape') pause();
      break;
    case 'paused':
      if (code === 'KeyP' || code === 'Escape' || code === 'Enter') resume();
      break;
    case 'levelup': {
      let i = ['Digit1', 'Digit2', 'Digit3'].indexOf(code);
      if (i < 0) i = ['Numpad1', 'Numpad2', 'Numpad3'].indexOf(code);
      if (i >= 0 && game.options[i]) pick(game.options[i]);
      break;
    }
    case 'over':
      if (code === 'Enter' || code === 'KeyR') startGame();
      break;
  }
});

document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-restart').addEventListener('click', startGame);
document.getElementById('btn-restart-p').addEventListener('click', startGame);
document.getElementById('btn-resume').addEventListener('click', resume);
document.getElementById('btn-pause').addEventListener('click', pause);
document.getElementById('btn-mute').addEventListener('click', toggleMute);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

// ---------- 调试接口（控制台里用 __mow 调）----------
function snapshot() {
  return {
    state: game.state,
    time: +game.time.toFixed(2),
    kills: game.kills,
    level: game.level,
    hp: +game.hp.toFixed(1),
    maxHp: game.maxHp,
    xp: +game.xp.toFixed(1),
    need: game.need,
    enemies: enemies.count,
    gems: gems.count,
    pos: [+player.x.toFixed(2), +player.z.toFixed(2)],
    fps: +perf.fps.toFixed(1),
  };
}

window.__mow = {
  CFG, UPGRADES, game, player, enemies, gems, fx, world, perf,
  start: startGame,
  snapshot,
  // 快进 seconds 秒（每步 1/60 秒）。autoPick=false 时停在升级界面。
  advance(seconds, opts = {}) {
    game.autoPick = opts.autoPick !== false;
    game.god = !!opts.god;
    const steps = Math.round(seconds * 60);
    for (let i = 0; i < steps && game.state === 'playing'; i++) step(1 / 60);
    game.autoPick = false;
    game.god = false;
    return snapshot();
  },
};

// ---------- 启动 ----------
ui.setMuted(audio.muted);
ui.menu(best);
requestAnimationFrame(frame);
