// 升级时随机给出的强化项。每项都能叠加，apply 直接改 game 里的倍率。
export const UPGRADES = [
  { id: 'dmg', icon: '⚔️', name: '锋利刀刃', desc: '斩击伤害 +25%', max: 8,
    apply: (g) => { g.dmgMul *= 1.25; } },
  { id: 'spd', icon: '🌪️', name: '疾风连斩', desc: '攻击间隔 -13%', max: 6,
    apply: (g) => { g.intervalMul *= 0.87; } },
  { id: 'rng', icon: '🌀', name: '剑气纵横', desc: '斩击范围 +16%', max: 6,
    apply: (g) => { g.rangeMul *= 1.16; } },
  { id: 'mov', icon: '👟', name: '神行百变', desc: '移动速度 +10%', max: 5,
    apply: (g) => { g.speedMul *= 1.1; } },
  { id: 'hp', icon: '❤️', name: '钢筋铁骨', desc: '生命上限 +25，并立即回复 25', max: 6,
    apply: (g) => { g.maxHp += 25; g.hp = Math.min(g.maxHp, g.hp + 25); } },
  { id: 'mag', icon: '🧲', name: '聚宝磁石', desc: '拾取范围 +45%', max: 5,
    apply: (g) => { g.pickupMul *= 1.45; } },
  { id: 'spin', icon: '💫', name: '回旋斩', desc: '旋风斩冷却 -18%，伤害 +30%', max: 5,
    apply: (g) => { g.spinCdMul *= 0.82; g.spinDmgMul *= 1.3; } },
  { id: 'reg', icon: '🌿', name: '生生不息', desc: '每秒回复 +0.8 生命', max: 5,
    apply: (g) => { g.regen += 0.8; } },
  { id: 'crit', icon: '💥', name: '致命一击', desc: '暴击率 +8%', max: 6,
    apply: (g) => { g.crit += 0.08; } },
];

// 从还没满级的强化里不重复地抽 n 个
export function pickUpgrades(levels, n = 3) {
  const pool = UPGRADES.filter((u) => (levels[u.id] || 0) < u.max);
  const out = [];
  while (out.length < n && pool.length) {
    out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return out;
}
