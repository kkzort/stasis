/**
 * STASIS Global & Offline-First Leaderboard Service.
 * Works immediately offline with local persistence + curated courier benchmarks,
 * and seamlessly syncs globally when Supabase URL + Anon Key are configured.
 */
const STORAGE_CALLSIGN = 'stasis_callsign_v1';
const STORAGE_LOCAL_BOARD = 'stasis_board_v1';

// Connected to STASIS live Supabase project (eu-central-1, RLS-protected publishable key)
export const SUPABASE_CONFIG = {
  url: (typeof window !== 'undefined' && window.STASIS_SUPABASE_URL) || 'https://nvlroecthrzhqyilfhwq.supabase.co',
  anonKey: (typeof window !== 'undefined' && window.STASIS_SUPABASE_ANON_KEY) || 'sb_publishable_EeTWG0fITBDTh263ZfRY2w_9myYvuAC',
};

const BENCHMARK_COURIERS = [
  { callsign: 'AETHER-09', score: 18400, ship: 'chronos' },
  { callsign: 'KRONOS', score: 14250, ship: 'ronin' },
  { callsign: 'NYX-7', score: 11800, ship: 'spectre' },
  { callsign: 'VALKYR', score: 9200, ship: 'valkyrie' },
  { callsign: 'SOLARIS', score: 6850, ship: 'monolith' },
  { callsign: 'VEX-4', score: 4900, ship: 'apex' },
  { callsign: 'ORION', score: 3100, ship: 'valkyrie' },
];

export class LeaderboardService {
  constructor() {
    this.callsign = this._loadCallsign();
    this.remoteCache = null;
  }

  isOnlineEnabled() {
    return Boolean(SUPABASE_CONFIG.url && SUPABASE_CONFIG.anonKey);
  }

  _loadCallsign() {
    try {
      const saved = (localStorage.getItem(STORAGE_CALLSIGN) || '').trim().toUpperCase();
      return saved ? saved.slice(0, 12) : 'KURYE-01';
    } catch {
      return 'KURYE-01';
    }
  }

  setCallsign(name) {
    const clean = String(name || '').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim().toUpperCase().slice(0, 12);
    this.callsign = clean || 'KURYE-01';
    try { localStorage.setItem(STORAGE_CALLSIGN, this.callsign); } catch {}
    return this.callsign;
  }

  getLocalBoard(playerBest = 0, playerShip = 'valkyrie') {
    const entries = BENCHMARK_COURIERS.map((e) => ({ ...e, isSelf: false }));
    if (playerBest > 0) {
      entries.push({ callsign: this.callsign, score: Math.floor(playerBest), ship: playerShip, isSelf: true });
    }
    entries.sort((a, b) => b.score - a.score);
    return entries.slice(0, 10);
  }

  async submitScore(score, ship = 'valkyrie') {
    const cleanScore = Math.floor(Number(score) || 0);
    if (cleanScore <= 0) return;
    try {
      const prev = JSON.parse(localStorage.getItem(STORAGE_LOCAL_BOARD) || '[]');
      prev.push({ callsign: this.callsign, score: cleanScore, ship, ts: Date.now() });
      prev.sort((a, b) => b.score - a.score);
      localStorage.setItem(STORAGE_LOCAL_BOARD, JSON.stringify(prev.slice(0, 10)));
    } catch {}

    if (!this.isOnlineEnabled()) return;
    try {
      await fetch(`${SUPABASE_CONFIG.url}/rest/v1/leaderboard`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_CONFIG.anonKey,
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ callsign: this.callsign, score: cleanScore, ship }),
      });
    } catch {}
  }

  async fetchTop(playerBest = 0, playerShip = 'valkyrie') {
    if (!this.isOnlineEnabled()) return this.getLocalBoard(playerBest, playerShip);
    try {
      const res = await fetch(
        `${SUPABASE_CONFIG.url}/rest/v1/leaderboard?select=callsign,score,ship&order=score.desc&limit=10`,
        {
          headers: {
            apikey: SUPABASE_CONFIG.anonKey,
          },
        }
      );
      if (!res.ok) return this.getLocalBoard(playerBest, playerShip);
      const rows = await res.json();
      this.remoteCache = rows.map((r) => ({
        callsign: r.callsign,
        score: Number(r.score) || 0,
        ship: r.ship || 'valkyrie',
        isSelf: r.callsign === this.callsign && Number(r.score) === Math.floor(playerBest),
      }));
      return this.remoteCache;
    } catch {
      return this.getLocalBoard(playerBest, playerShip);
    }
  }
}
