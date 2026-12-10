export const COLORS = {
  bg: 0x0a0a0c,
  fog: 0x0a0a0c,
  obsidian: 0x111116,
  obsidianDark: 0x0d0d11,
  monolith: 0x15151b,
  gold: 0xd4af37,
  amber: 0xffb800,
  crimson: 0xff1e42,
  crimsonGlow: 0xff385c,
  ice: 0x8bb8d6,
  white: 0xf3f2ee,
};

export const THEMES = [
  {
    id: 'obsidian',
    name: 'Obsidyen & Altın',
    cost: 0,
    bg: 0x0a0a0c,
    accent: 0xe5b84b,
    pillar: 0x13141c,
    deck: 0x0d0e14,
    cssBg: '#08080A',
    cssAccent: '#E5B84B',
  },
  {
    id: 'glacier',
    name: 'Buzul & Kobalt',
    cost: 10,
    bg: 0x0a111a,
    accent: 0x58a6ff,
    pillar: 0x142030,
    deck: 0x0c1522,
    cssBg: '#0A111A',
    cssAccent: '#58A6FF',
  },
  {
    id: 'copper',
    name: 'Kızıl Çöl & Bakır',
    cost: 25,
    bg: 0x120b09,
    accent: 0xe07a47,
    pillar: 0x201410,
    deck: 0x170e0b,
    cssBg: '#120B09',
    cssAccent: '#E07A47',
  },
];

export const SHIPS = [
  { id: 'valkyrie', name: 'Valkyrie', desc: '+%20 Near-Miss Alanı', color: 0xe5b84b, cost: 0 },
  { id: 'apex', name: 'Apex', desc: 'Hızlı Tepki · Uzun Faz', color: 0xe8edf5, cost: 15 },
  { id: 'monolith', name: 'Monolith', desc: 'Başlangıç Kalkanı', color: 0xffb800, cost: 30 },
  { id: 'spectre', name: 'Spectre', desc: '-%25 Stasis Tüketimi', color: 0x58a6ff, cost: 45 },
  { id: 'ronin', name: 'Ronin', desc: '×2 Kristal Puanı', color: 0xff4d6d, cost: 60 },
  { id: 'chronos', name: 'Chronos', desc: '2× Zamanı Geri Sarma', color: 0xfff3cc, cost: 85 },
];

export const MISSIONS = [
  { id: 'm_crystals', name: 'Kristal Avcısı', desc: 'Tek oyunda 4 kristal duvar kır', target: 4, reward: 12 },
  { id: 'm_nearmiss', name: 'Milimetrik Geçiş', desc: 'Tek oyunda 6 Near-Miss yap', target: 6, reward: 12 },
  { id: 'm_boost', name: 'Hız Tutkunu', desc: 'Tek oyunda 2 Hız Halkası/Rampa kullan', target: 2, reward: 12 },
];

export const UPGRADES = [
  { id: 'stasisCap', name: 'Stasis Rezervi', desc: 'Enerji daha yavaş tükenir', costs: [8, 16, 28] },
  { id: 'magnet', name: 'Kristal Çekimi', desc: 'Yakındaki kristalleri çeker', costs: [8, 16, 28] },
  { id: 'dashEff', name: 'Faz Verimliliği', desc: 'Faz atılımı daha az enerji harcar', costs: [8, 16, 28] },
];

export const ACHIEVEMENTS = [
  { id: 'iron_will', name: 'Demir İrade', desc: 'Stasis kullanmadan 250m geç', reward: 10 },
  { id: 'phase_master', name: 'Faz Ustası', desc: 'Tek koşuda 3 Faz Geçişi yap', reward: 15 },
  { id: 'glass_breaker', name: 'Kristal Kırıcı', desc: 'Toplam 5 Kristal Duvar parçala', reward: 10 },
  { id: 'boss_slayer', name: 'Avcı Avlandı', desc: 'Monolit Gözü Bossunu atlat', reward: 20 },
  { id: 'inverted', name: 'Ters Evren', desc: '180° Tersine Dönüş kapısından geç', reward: 10 },
];

export const SECTORS = [
  { id: 1, name: 'SEKTÖR 01', sub: 'MONOLİT', lore: 'Kayıt 01 · Kule sessizliğe gömüldü.', minDist: 0, fogColor: 0x0a0a0c, fogDensity: 0.015, accent: 0xd4af37 },
  { id: 2, name: 'SEKTÖR 02', sub: 'LAZER ÇEKİRDEĞİ', lore: 'Kayıt 02 · Zaman çekirdeği dengesiz.', minDist: 500, fogColor: 0x0f0a0e, fogDensity: 0.016, accent: 0xffb800 },
  { id: 3, name: 'SEKTÖR 03', sub: 'KRİTİK KATMAN', lore: 'Kayıt 03 · Enerji ağı kesintiye giriyor.', minDist: 1050, fogColor: 0x13090c, fogDensity: 0.017, accent: 0xff5a36 },
  { id: 4, name: 'SEKTÖR 04', sub: 'KULE ÇÖKÜŞÜ', lore: 'Kayıt 04 · Sadece son kurye kaldı.', minDist: 1650, fogColor: 0x090b12, fogDensity: 0.018, accent: 0x8bb8d6 },
];

export const TRACK = {
  width: 9.6,
  halfWidth: 4.8,
  playableHalfWidth: 3.9,
  lanePositions: [-2.85, 0, 2.85],
  segmentLength: 24,
  segmentCount: 9,
  recycleZ: 28,
};

export const GAME = {
  baseSpeed: 28,
  maxSpeed: 60,
  speedRampPerSec: 0.44,
  normalTimeScale: 1.0,
  stasisTimeScale: 0.05,
  stasisDrainPerSec: 32,
  dashEnergyCost: 24,
  dashDuration: 0.24,
  nearMissEnergyGain: 25,
  shardEnergyGain: 12,
  comboTimeout: 6.8,
  nearMissMargin: 1.22,
  nearMissBonusBase: 150,
  perfectPhaseWindowMs: 480,
  overdriveComboThreshold: 5,
  hitStopDuration: 0.042,
  bossIntervalDist: 950,
  storageBestKey: 'stasis_best_score_v1',
  storageSettingsKey: 'stasis_settings_v2',
  storageMetaKey: 'stasis_meta_v3',
  storageGhostKey: 'stasis_ghost_v3',
};

export const PLAYER = {
  baseY: 0.72,
  radius: 0.42,
  hurtHalfX: 0.34,
  hurtHalfY: 0.44,
  hurtHalfZ: 0.48,
  lateralLerp: 14.5,
  jumpVelocity: 14.0,
  gravity: 37.5,
  jumpBufferMs: 120,
  doubleTapMs: 280,
  swipeUpThresholdPx: 36,
  swipeDownThresholdPx: 38,
};

/**
 * Deterministic Mulberry32 PRNG for Daily Seed mode.
 */
export function createSeededRng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodaySeed() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
