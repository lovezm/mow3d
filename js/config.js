// 所有可调数值集中在这里，改手感只动这个文件。
export const CFG = {
  world: {
    tile: 64,           // 草丛循环边长（地面无限延展）
    grassCount: 3000,   // 草丛实例数
    fogNear: 36,
    fogFar: 86,
  },
  player: {
    radius: 0.55,
    speed: 8.5,
    maxHp: 100,
    pickupRadius: 3.2,
    iframes: 0.45,      // 受击后的无敌时间（秒）
  },
  slash: {
    interval: 0.8,      // 自动斩击间隔（秒）
    range: 3.4,
    arc: Math.PI * 0.95, // 扇形角度，约 170°
    damage: 10,
    critChance: 0.1,
    critMult: 2,
    knockback: 7,
    sweep: 0.16,        // 挥剑动画时长
  },
  spin: {
    cooldown: 5,
    range: 5.2,
    damage: 24,
    knockback: 11,
    dur: 0.32,
  },
  enemy: {
    max: 360,
    spawnMinR: 19,
    spawnMaxR: 27,
    contactCd: 0.7,     // 同一只怪两次接触伤害的间隔
    eliteEvery: 45,     // 每隔多少秒出一只精英
    types: [
      { name: '小怪', hp: 10, speed: 3.0, dmg: 7, radius: 0.55, scale: 1.0, xp: 1, color: 0xe5484d },
      { name: '疾行者', hp: 6, speed: 5.0, dmg: 5, radius: 0.42, scale: 0.78, xp: 1, color: 0xf5a524 },
      { name: '重甲', hp: 120, speed: 1.9, dmg: 18, radius: 1.0, scale: 1.75, xp: 8, color: 0x8e4ec6 },
      { name: '精英', hp: 900, speed: 2.3, dmg: 28, radius: 1.5, scale: 2.6, xp: 40, color: 0x30363d },
    ],
  },
  gem: { max: 400, collectR: 0.8 },
  fx: { particles: 360, numbers: 36, slashes: 6 },
};

// 难度随存活时间上升
export function difficulty(t) {
  return {
    hpMul: 1 + t / 80 + (t / 160) ** 2,
    dmgMul: 1 + t / 300,
    spawnPerSec: Math.min(2.2 + t / 12, 18),
  };
}

// 升到下一级所需经验
export function xpNeed(level) {
  return Math.floor(5 + level * 4 + Math.pow(level, 1.9));
}
