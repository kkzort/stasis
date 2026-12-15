import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ACHIEVEMENTS, GAME, MISSIONS, PLAYER, SECTORS, SHIPS, THEMES, TRACK, UPGRADES, createSeededRng, getTodaySeed } from './config.js';
import { SoundEngine } from './audio.js';
import { World } from './world.js';
import { Player } from './player.js';
import { ParticleSystem } from './particles.js';
import { ObstacleManager } from './obstacles.js';
import { HunterBoss } from './boss.js';
import { GhostSystem } from './ghost.js';
import { LeaderboardService } from './leaderboard.js';

const ROMAN = ['I', 'II', 'III', 'IV'];
const I18N = {
  tr: {
    market: 'MARKET', chars_tab: 'KARAKTERLER', upgrades: 'GELİŞTİRME', records: 'KAYITLAR', crystals_lbl: 'VERİ KRİSTALİ', ship_lbl: 'KARAKTER SEÇİMİ', theme_lbl: 'ATMOSFER TEMASI',
    tagline: 'Basılı tut zaman aksın. Bırak, dursun.', tap_start: 'BAŞLAMAK İÇİN DOKUN', rewind_title: 'ZAMAN KIRILMASI', rewind_desc: 'Son 1.5 saniyeyi geriye sarıp tekrar dene.', rewind_cta: '↺ ZAMANI GERİ SAR', skip: 'Geç',
    paused: 'DURAKLATILDI', settings: 'AYARLAR', resume: 'DEVAM ET', close: 'KAPAT', lang_lbl: 'Dil', sens_lbl: 'Hassasiyet', sound_lbl: 'Ses', music_lbl: 'Müzik', sfx_lbl: 'Efektler', qual_lbl: 'Grafik', haptics_lbl: 'Titreşim', shake_lbl: 'Sarsıntı',
    on: 'Açık', off: 'Kapalı', q_high: 'Yüksek', q_perf: 'Performans', restart: 'Yeniden Başla', main_menu: 'Ana Menü', reset_data: 'Verileri Sıfırla', reset_confirm: 'Emin misin? Tekrar dokun',
    new_record: 'YENİ REKOR (+5 ◆)', best: 'En İyi', best_caps: 'EN İYİ', score_caps: 'SKOR', free_run: 'SERBEST KOŞU', combo: 'Kombo', retry: 'TEKRAR DENE', share_card: 'Skor Kartı', selected: 'SEÇİLİ', select: 'SEÇ',
    missions_lbl: 'GÖREVLER', logs_lbl: 'MONOLİT KAYITLARI', ach_lbl: 'BAŞARIMLAR', dist_lbl: 'Mesafe',
    th_obsidian: 'Obsidyen & Altın', th_glacier: 'Buzul & Kobalt', th_copper: 'Kızıl Çöl & Bakır',
    sh_valkyrie: '+%20 Near-Miss Alanı', sh_apex: 'Hızlı Tepki · Uzun Faz', sh_monolith: 'Başlangıç Kalkanı', sh_spectre: '-%25 Stasis Tüketimi', sh_ronin: '×2 Kristal Puanı', sh_chronos: '2× Zamanı Geri Sarma',
    up_stasisCap_n: 'Stasis Rezervi', up_stasisCap_d: 'Enerji daha yavaş tükenir', up_magnet_n: 'Kristal Çekimi', up_magnet_d: 'Yakındaki kristalleri çeker', up_dashEff_n: 'Faz Verimliliği', up_dashEff_d: 'Faz atılımı daha az enerji harcar',
    ms_m_crystals_n: 'Kristal Avcısı', ms_m_crystals_d: 'Tek oyunda 4 kristal duvar kır', ms_m_nearmiss_n: 'Milimetrik Geçiş', ms_m_nearmiss_d: 'Tek oyunda 6 Near-Miss yap', ms_m_boost_n: 'Hız Tutkunu', ms_m_boost_d: 'Tek oyunda 2 Hız Halkası/Rampa kullan',
    ac_iron_will_n: 'Demir İrade', ac_iron_will_d: 'Stasis kullanmadan 250m geç', ac_phase_master_n: 'Faz Ustası', ac_phase_master_d: 'Tek koşuda 3 Faz Geçişi yap', ac_glass_breaker_n: 'Kristal Kırıcı', ac_glass_breaker_d: '5 Kristal Duvar parçala', ac_boss_slayer_n: 'Avcı Avlandı', ac_boss_slayer_d: 'Monolit Gözü Bossunu atlat', ac_inverted_n: 'Ters Evren', ac_inverted_d: '180° Tersine Dönüş kapısından geç',
    lore_0: 'Kayıt 01 · Kule sessizliğe gömüldü.', lore_1: 'Kayıt 02 · Zaman çekirdeği dengesiz.', lore_2: 'Kayıt 03 · Enerji ağı kesintiye giriyor.', lore_3: 'Kayıt 04 · Sadece son kurye kaldı.',
    lb_lbl: 'LİDERLİK TABLOSU', callsign_ph: 'TAKMA AD'
  },
  en: {
    market: 'MARKET', chars_tab: 'CHARACTERS', upgrades: 'UPGRADES', records: 'RECORDS', crystals_lbl: 'DATA CRYSTALS', ship_lbl: 'SELECT CHARACTER', theme_lbl: 'ATMOSPHERE THEME',
    tagline: 'Hold to flow time. Release to freeze.', tap_start: 'TAP TO LAUNCH', rewind_title: 'TIME FRACTURE', rewind_desc: 'Rewind the last 1.5 seconds and try again.', rewind_cta: '↺ REWIND TIME', skip: 'Skip',
    paused: 'PAUSED', settings: 'SETTINGS', resume: 'RESUME', close: 'CLOSE', lang_lbl: 'Language', sens_lbl: 'Sensitivity', sound_lbl: 'Audio', music_lbl: 'Music', sfx_lbl: 'SFX', qual_lbl: 'Graphics', haptics_lbl: 'Haptics', shake_lbl: 'Camera Shake',
    on: 'On', off: 'Off', q_high: 'High', q_perf: 'Performance', restart: 'Restart', main_menu: 'Main Menu', reset_data: 'Reset Data', reset_confirm: 'Tap again to confirm',
    new_record: 'NEW RECORD (+5 ◆)', best: 'Best', best_caps: 'BEST', score_caps: 'SCORE', free_run: 'ENDLESS RUN', combo: 'Combo', retry: 'TRY AGAIN', share_card: 'Score Card', selected: 'ACTIVE', select: 'SELECT',
    missions_lbl: 'MISSIONS', logs_lbl: 'MONOLITH LOGS', ach_lbl: 'ACHIEVEMENTS', dist_lbl: 'Distance',
    th_obsidian: 'Obsidian & Gold', th_glacier: 'Glacier & Cobalt', th_copper: 'Crimson & Copper',
    sh_valkyrie: '+20% Near-Miss Range', sh_apex: 'Fast Steer · Long Phase', sh_monolith: 'Starting Shield', sh_spectre: '-25% Stasis Drain', sh_ronin: '2× Crystal Score', sh_chronos: '2× Time Rewinds',
    up_stasisCap_n: 'Stasis Reserve', up_stasisCap_d: 'Slows down Stasis energy drain', up_magnet_n: 'Crystal Magnet', up_magnet_d: 'Pulls nearby crystals toward you', up_dashEff_n: 'Phase Efficiency', up_dashEff_d: 'Phase Dash costs less energy',
    ms_m_crystals_n: 'Crystal Hunter', ms_m_crystals_d: 'Shatter 4 crystal walls in one run', ms_m_nearmiss_n: 'Razor Edge', ms_m_nearmiss_d: 'Score 6 Near-Misses in one run', ms_m_boost_n: 'Velocity Surge', ms_m_boost_d: 'Use 2 Boost Rings or Pads in one run',
    ac_iron_will_n: 'Iron Will', ac_iron_will_d: 'Reach 250m without using Stasis', ac_phase_master_n: 'Phase Master', ac_phase_master_d: 'Phase through 3 hazards in one run', ac_glass_breaker_n: 'Glass Breaker', ac_glass_breaker_d: 'Shatter 5 crystal walls total', ac_boss_slayer_n: 'Hunter Outrun', ac_boss_slayer_d: 'Survive the Monolith Eye Boss', ac_inverted_n: 'Inverted World', ac_inverted_d: 'Pass through a 180° Inversion Gate',
    lore_0: 'Log 01 · The tower fell into silence.', lore_1: 'Log 02 · The time core is unstable.', lore_2: 'Log 03 · Power grid failing.', lore_3: 'Log 04 · Only the last courier remains.',
    lb_lbl: 'LEADERBOARD', callsign_ph: 'CALLSIGN'
  },
  de: {
    market: 'MARKT', chars_tab: 'CHARAKTERE', upgrades: 'UPGRADES', records: 'DATEN', crystals_lbl: 'DATENKRISTALLE', ship_lbl: 'CHARAKTER WÄHLEN', theme_lbl: 'ATMOSPHÄRE',
    tagline: 'Halten für Zeitfluss. Loslassen stoppt.', tap_start: 'TIPPEN ZUM STARTEN', rewind_title: 'ZEITBRUCH', rewind_desc: 'Spule die letzten 1,5 Sekunden zurück.', rewind_cta: '↺ ZEIT ZURÜCKSPULEN', skip: 'Überspringen',
    paused: 'PAUSIERT', settings: 'EINSTELLUNGEN', resume: 'WEITER', close: 'SCHLIESSEN', lang_lbl: 'Sprache', sens_lbl: 'Empfindlichkeit', sound_lbl: 'Ton', music_lbl: 'Musik', sfx_lbl: 'Effekte', qual_lbl: 'Grafik', haptics_lbl: 'Vibration', shake_lbl: 'Kamera-Wackeln',
    on: 'An', off: 'Aus', q_high: 'Hoch', q_perf: 'Leistung', restart: 'Neustart', main_menu: 'Hauptmenü', reset_data: 'Daten löschen', reset_confirm: 'Erneut tippen',
    new_record: 'NEUER REKORD (+5 ◆)', best: 'Beste', best_caps: 'BESTE', score_caps: 'PUNKTE', free_run: 'ENDLOSLAUF', combo: 'Kombo', retry: 'NOCHMAL', share_card: 'Punktekarte', selected: 'AKTIV', select: 'WÄHLEN',
    missions_lbl: 'MISSIONEN', logs_lbl: 'MONOLITH-LOGS', ach_lbl: 'ERFOLGE', dist_lbl: 'Distanz',
    th_obsidian: 'Obsidian & Gold', th_glacier: 'Gletscher & Kobalt', th_copper: 'Wüste & Kupfer',
    sh_valkyrie: '+20% Near-Miss-Radius', sh_apex: 'Schneller · Lange Phase', sh_monolith: 'Start-Schild', sh_spectre: '-25% Stasis-Verbrauch', sh_ronin: '2× Kristallpunkte', sh_chronos: '2× Zeit-Rückspulung',
    up_stasisCap_n: 'Stasis-Reserve', up_stasisCap_d: 'Energie sinkt langsamer', up_magnet_n: 'Kristallmagnet', up_magnet_d: 'Zieht nahe Kristalle an', up_dashEff_n: 'Phasen-Effizienz', up_dashEff_d: 'Phasensprung kostet weniger Energie',
    ms_m_crystals_n: 'Kristalljäger', ms_m_crystals_d: '4 Kristallwände in einem Lauf', ms_m_nearmiss_n: 'Haarscharf', ms_m_nearmiss_d: '6 Near-Misses in einem Lauf', ms_m_boost_n: 'Tempoboost', ms_m_boost_d: '2 Boost-Ringe oder Rampen nutzen',
    ac_iron_will_n: 'Eiserner Wille', ac_iron_will_d: '250m ohne Stasis erreichen', ac_phase_master_n: 'Phasenmeister', ac_phase_master_d: '3 Phasen-Durchbrüche in einem Lauf', ac_glass_breaker_n: 'Glasbrecher', ac_glass_breaker_d: '5 Kristallwände zerstören', ac_boss_slayer_n: 'Jäger entkommen', ac_boss_slayer_d: 'Monolith-Auge Boss überleben', ac_inverted_n: 'Kopfstehende Welt', ac_inverted_d: 'Durch ein 180°-Portal fliegen',
    lore_0: 'Log 01 · Der Turm verstummte.', lore_1: 'Log 02 · Der Zeitkern ist instabil.', lore_2: 'Log 03 · Das Energienetz bricht ein.', lore_3: 'Log 04 · Nur der letzte Kurier blieb.',
    lb_lbl: 'RANGLISTE', callsign_ph: 'RUFNAME'
  },
  es: {
    market: 'TIENDA', chars_tab: 'PERSONAJES', upgrades: 'MEJORAS', records: 'REGISTROS', crystals_lbl: 'CRISTALES DE DATOS', ship_lbl: 'ELEGIR PERSONAJE', theme_lbl: 'TEMA ATMOSFÉRICO',
    tagline: 'Mantén para fluir. Suelta para congelar.', tap_start: 'TOCA PARA INICIAR', rewind_title: 'FRACTURA TEMPORAL', rewind_desc: 'Rebobina los últimos 1.5 segundos.', rewind_cta: '↺ REBOBINAR TIEMPO', skip: 'Omitir',
    paused: 'EN PAUSA', settings: 'AJUSTES', resume: 'CONTINUAR', close: 'CERRAR', lang_lbl: 'Idioma', sens_lbl: 'Sensibilidad', sound_lbl: 'Sonido', music_lbl: 'Música', sfx_lbl: 'Efectos', qual_lbl: 'Gráficos', haptics_lbl: 'Vibración', shake_lbl: 'Sacudida',
    on: 'Sí', off: 'No', q_high: 'Alta', q_perf: 'Rendimiento', restart: 'Reiniciar', main_menu: 'Menú Principal', reset_data: 'Borrar Datos', reset_confirm: 'Toca otra vez',
    new_record: 'NUEVO RÉCORD (+5 ◆)', best: 'Récord', best_caps: 'RÉCORD', score_caps: 'PUNTOS', free_run: 'CARRERA INFINITA', combo: 'Combo', retry: 'REINTENTAR', share_card: 'Tarjeta', selected: 'ACTIVO', select: 'ELEGIR',
    missions_lbl: 'MISIONES', logs_lbl: 'REGISTROS', ach_lbl: 'LOGROS', dist_lbl: 'Distancia',
    th_obsidian: 'Obsidiana y Oro', th_glacier: 'Glaciar y Cobalto', th_copper: 'Desierto y Cobre',
    sh_valkyrie: '+20% Rango Near-Miss', sh_apex: 'Giro Rápido · Fase Larga', sh_monolith: 'Escudo Inicial', sh_spectre: '-25% Consumo Stasis', sh_ronin: '2× Puntos de Cristal', sh_chronos: '2× Rebobinados',
    up_stasisCap_n: 'Reserva Stasis', up_stasisCap_d: 'La energía baja más lento', up_magnet_n: 'Imán de Cristales', up_magnet_d: 'Atrae cristales cercanos', up_dashEff_n: 'Eficiencia de Fase', up_dashEff_d: 'El impulso cuesta menos energía',
    ms_m_crystals_n: 'Cazador de Cristal', ms_m_crystals_d: 'Rompe 4 muros en una carrera', ms_m_nearmiss_n: 'Al Límite', ms_m_nearmiss_d: 'Logra 6 Near-Miss en una carrera', ms_m_boost_n: 'Velocidad Pura', ms_m_boost_d: 'Usa 2 Aros o Rampas en una carrera',
    ac_iron_will_n: 'Voluntad de Hierro', ac_iron_will_d: 'Llega a 250m sin usar Stasis', ac_phase_master_n: 'Maestro de Fase', ac_phase_master_d: 'Atraviesa 3 obstáculos en una carrera', ac_glass_breaker_n: 'Rompecristales', ac_glass_breaker_d: 'Rompe 5 muros de cristal en total', ac_boss_slayer_n: 'Cazador Superado', ac_boss_slayer_d: 'Sobrevive al Jefe Ojo Monolito', ac_inverted_n: 'Mundo Invertido', ac_inverted_d: 'Cruza un portal de 180°',
    lore_0: 'Reg. 01 · La torre quedó en silencio.', lore_1: 'Reg. 02 · El núcleo temporal es inestable.', lore_2: 'Reg. 03 · La red eléctrica falla.', lore_3: 'Reg. 04 · Solo queda el último mensajero.',
    lb_lbl: 'CLASIFICACIÓN', callsign_ph: 'APODO'
  },
};

export class StasisGame {
  constructor() {
    this.root = document.getElementById('game-root');
    this.canvas = document.getElementById('game-canvas');
    this.ui = {
      hud: document.getElementById('hud'),
      score: document.getElementById('hud-score'),
      bossHud: document.getElementById('boss-hud'),
      bossPips: document.getElementById('boss-pips'),
      energyFill: document.getElementById('hud-energy-fill'),
      feedbackLayer: document.getElementById('feedback-layer'),
      hint: document.getElementById('hud-hint'),
      stasisOverlay: document.getElementById('stasis-overlay'),
      speedLines: document.getElementById('speed-lines'),
      flashOverlay: document.getElementById('flash-overlay'),
      sectorBanner: document.getElementById('sector-banner'),
      sectorNum: document.getElementById('sector-num'),
      sectorName: document.getElementById('sector-name'),
      sectorLore: document.getElementById('sector-lore'),
      screenStart: document.getElementById('screen-start'),
      startBestRow: document.getElementById('start-best-row'),
      startBestVal: document.getElementById('start-best-val'),
      startCredits: document.getElementById('start-credits'),
      btnOpenHangar: document.getElementById('btn-open-hangar'),
      screenHangar: document.getElementById('screen-hangar'),
      hangarCreditsVal: document.getElementById('hangar-credits-val'),
      hangarShips: document.getElementById('hangar-ships'),
      hangarThemes: document.getElementById('hangar-themes'),
      tabAtelier: document.getElementById('tab-atelier'),
      tabUpgrades: document.getElementById('tab-upgrades'),
      tabRecords: document.getElementById('tab-records'),
      panelAtelier: document.getElementById('panel-atelier'),
      panelUpgrades: document.getElementById('panel-upgrades'),
      panelRecords: document.getElementById('panel-records'),
      screenRewind: document.getElementById('screen-rewind'),
      btnRewindNow: document.getElementById('btn-rewind-now'),
      btnRewindSkip: document.getElementById('btn-rewind-skip'),
      btnShareCard: document.getElementById('btn-share-card'),
      btnCloseHangar: document.getElementById('btn-close-hangar'),
      screenPause: document.getElementById('screen-pause'),
      pauseTitle: document.getElementById('pause-title'),
      btnResume: document.getElementById('btn-resume'),
      btnResumeLabel: document.getElementById('btn-resume-label'),
      pauseLinks: document.getElementById('pause-links'),
      btnPauseRestart: document.getElementById('btn-pause-restart'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),
      btnGoMenu: document.getElementById('btn-go-menu'),
      btnOpenSettings: document.getElementById('btn-open-settings'),
      setSens: document.getElementById('set-sens'),
      setSensVal: document.getElementById('set-sens-val'),
      btnQualHigh: document.getElementById('btn-qual-high'),
      btnQualPerf: document.getElementById('btn-qual-perf'),
      btnHaptics: document.getElementById('btn-haptics'),
      btnShake: document.getElementById('btn-shake'),
      btnResetData: document.getElementById('btn-reset-data'),
      langSwitch: document.getElementById('lang-switch'),
      screenGameOver: document.getElementById('screen-gameover'),
      goScore: document.getElementById('go-score'),
      goEarned: document.getElementById('go-earned'),
      goBest: document.getElementById('go-best'),
      goNearMiss: document.getElementById('go-nearmiss'),
      goCombo: document.getElementById('go-combo'),
      goNewBest: document.getElementById('go-new-best'),
      btnStart: document.getElementById('btn-start'),
      btnRestart: document.getElementById('btn-restart'),
      btnMusic: document.getElementById('btn-music'),
      btnSfx: document.getElementById('btn-sfx'),
      btnPause: document.getElementById('btn-pause'),
    };

    this.settings = this._loadSettings();
    this.meta = this._loadMeta();
    this.dailyMode = false;

    const initW = Math.max(1, this.root.clientWidth || window.innerWidth);
    const initH = Math.max(1, this.root.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(initW, initH, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();

    this.baseFov = this._computeBaseFov();
    this.camera = new THREE.PerspectiveCamera(this.baseFov, initW / initH, 0.1, 240);
    // Start in dramatic hero low-angle composition beside the gliding stealth vessel
    this.camera.position.set(2.4, 2.0, 4.6);
    this.camera.lookAt(0, 0.9, -4);

    this.composer = null;
    this.bloomPass = null;
    this._setupPostProcessing(initW, initH);

    this.audio = new SoundEngine();
    this.world = new World(this.scene, this.renderer);
    this.player = new Player(this.scene);
    this.particles = new ParticleSystem(this.scene);
    this.obstacles = new ObstacleManager(this.scene);
    this.boss = new HunterBoss(this.scene);
    this.ghost = new GhostSystem(this.scene);
    this.leaderboard = new LeaderboardService();
    this.nextBossDist = GAME.bossIntervalDist;

    this._applyCosmetics();

    // State
    this.state = 'start'; // 'start' | 'playing' | 'paused' | 'crashing' | 'gameover'
    this.pauseOrigin = 'playing';
    this.score = 0;
    this.bestScore = this._loadBestScore();
    this.distance = 0;
    this.speed = GAME.baseSpeed;
    this.timeScale = GAME.normalTimeScale;
    this.stasisEnergy = 100;
    this.stasisActive = false;
    this.lastStasisExitTime = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.nearMissCount = 0;
    this.sectorIndex = 0;
    this.gameTime = 0;
    this.realElapsed = 0;
    this.launchGrace = 0;
    this.hintShownTime = 0;

    // Camera & Feel
    this.hitStopTimer = 0;
    this.fovPunch = 0;
    this.cameraDip = 0;
    this.cameraShake = 0;
    this.crashTimer = 0;
    this.speedSurgeTimer = 0;
    this.rewindsLeft = this.meta.ship === 'chronos' ? 2 : 1;
    this.rewindBuffer = [];
    this.rewindAcc = 0;
    this.rewindAnim = 0;
    this.rewindSnap = null;
    this.inverted = false;
    this.invertTimer = 0;
    this.camFlip = 0;
    this.usedStasisThisRun = false;
    this.phasesThisRun = 0;
    this.crystalsThisRun = 0;
    this.boostsThisRun = 0;
    this.runCredits = 0;
    this.echoLife = 0;
    this.parallaxX = 0;
    this.parallaxY = 0;
    this.onboardStep = 0;
    this.blackoutTimer = 0;
    this.blackoutDim = 0;
    this.nextBlackoutDist = 420;
    this.bossMaxSalvos = 3;

    // Input (mobile-first: continuous hold + mid-hold vertical flicks + 2nd-finger jump)
    this.pointerActive = false;
    this.activePointerId = null;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.flickAccumY = 0;
    this.flickAccumX = 0;
    this.flickWindowStart = 0;
    this.gestureCooldownUntil = 0;
    this.lastTapTime = 0;
    this.keys = new Set();

    this._applyLang();
    this._syncSettingsUI();
    this._refreshStartBest();
    this._bindEvents();

    this.lastFrameTime = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _setupPostProcessing(w, h) {
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.38, 0.42, 0.66);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } catch {
      this.composer = null;
    }
  }

  _loadMeta() {
    try {
      const p = JSON.parse(localStorage.getItem(GAME.storageMetaKey) || '{}');
      return {
        credits: Math.max(0, Number(p.credits) || 0),
        ship: p.ship || 'valkyrie',
        theme: p.theme || 'obsidian',
        unlockedShips: Array.isArray(p.unlockedShips) ? p.unlockedShips : ['valkyrie'],
        unlockedThemes: Array.isArray(p.unlockedThemes) ? p.unlockedThemes : ['obsidian'],
        achievements: Array.isArray(p.achievements) ? p.achievements : [],
        missionsDone: Array.isArray(p.missionsDone) ? p.missionsDone : [],
        upgrades: { stasisCap: 0, magnet: 0, dashEff: 0, ...(p.upgrades || {}) },
        stats: { totalDist: 0, totalNm: 0, totalCrystals: 0, bosses: 0, maxSector: 1, ...(p.stats || {}) },
        onboarded: Boolean(p.onboarded),
        totalCrystals: Math.max(0, Number(p.totalCrystals) || 0),
      };
    } catch {
      return {
        credits: 0, ship: 'valkyrie', theme: 'obsidian', unlockedShips: ['valkyrie'], unlockedThemes: ['obsidian'],
        achievements: [], missionsDone: [], upgrades: { stasisCap: 0, magnet: 0, dashEff: 0 },
        stats: { totalDist: 0, totalNm: 0, totalCrystals: 0, bosses: 0, maxSector: 1 }, onboarded: false, totalCrystals: 0,
      };
    }
  }

  _getDashCost() { return Math.max(12, GAME.dashEnergyCost - (this.meta.upgrades.dashEff || 0) * 4); }
  _getDrainRate() {
    const base = GAME.stasisDrainPerSec * (1 - (this.meta.upgrades.stasisCap || 0) * 0.12);
    return this.meta.ship === 'spectre' ? base * 0.75 : base;
  }
  _getMagnetRadius() { return 1.15 + (this.meta.upgrades.magnet || 0) * 0.95; }

  _renderBossPips() {
    this.ui.bossHud.classList.toggle('hidden', !this.boss.active);
    if (!this.boss.active) return;
    this.ui.bossPips.innerHTML = Array.from({ length: this.bossMaxSalvos }, (_, i) =>
      `<span class="boss-pip ${i >= this.boss.salvosLeft ? 'spent' : ''}"></span>`
    ).join('');
  }

  _checkMission(id, val) {
    if (!this.meta.missionsDone) this.meta.missionsDone = [];
    if (this.meta.missionsDone.includes(id)) return;
    const m = MISSIONS.find((x) => x.id === id);
    if (m && val >= m.target) {
      this.meta.missionsDone.push(id);
      this.meta.credits += m.reward;
      this._saveMeta();
      this._applyCosmetics();
      this.audio.playOverdrive();
    }
  }

  _unlockAchievement(id) {
    if (this.meta.achievements.includes(id)) return;
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (!a) return;
    this.meta.achievements.push(id);
    this.meta.credits += a.reward;
    this._saveMeta();
    this._applyCosmetics();
    this._spawnKineticPop(`BAŞARIM · ${a.name.toUpperCase()} (+${a.reward} ◆)`, true);
    this.audio.playOverdrive();
  }

  _downloadShareCard() {
    const theme = THEMES.find((t) => t.id === this.meta.theme) || THEMES[0];
    const sc = document.createElement('canvas');
    sc.width = 1080;
    sc.height = 1920;
    const g = sc.getContext('2d');
    g.fillStyle = theme.cssBg;
    g.fillRect(0, 0, 1080, 1920);
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 2;
    g.strokeRect(64, 64, 952, 1792);
    g.fillStyle = '#F5F4F0';
    g.textAlign = 'center';
    g.font = '200 112px -apple-system, BlinkMacSystemFont, sans-serif';
    g.fillText('S T A S I S', 540, 310);
    g.fillStyle = theme.cssAccent;
    g.fillRect(460, 370, 160, 3);
    g.fillStyle = 'rgba(245,244,240,0.52)';
    g.font = '500 32px -apple-system, sans-serif';
    g.fillText(this._t('free_run'), 540, 450);
    g.fillStyle = '#FFFFFF';
    g.font = '200 220px -apple-system, sans-serif';
    g.fillText(Math.floor(this.score).toLocaleString(), 540, 920);
    g.fillStyle = theme.cssAccent;
    g.font = '600 34px -apple-system, sans-serif';
    g.fillText(this._t('score_caps'), 540, 990);
    [
      { v: this.bestScore.toLocaleString(), l: this._t('best_caps') },
      { v: String(this.nearMissCount), l: 'NEAR-MISS' },
      { v: `×${this.maxCombo}`, l: this._t('combo').toUpperCase() },
    ].forEach((c, i) => {
      const cx = 240 + i * 300;
      g.fillStyle = '#F5F4F0';
      g.font = '400 72px -apple-system, sans-serif';
      g.fillText(c.v, cx, 1340);
      g.fillStyle = 'rgba(245,244,240,0.48)';
      g.font = '500 28px -apple-system, sans-serif';
      g.fillText(c.l, cx, 1400);
    });
    const a = document.createElement('a');
    a.download = `stasis-skor-${Math.floor(this.score)}.png`;
    a.href = sc.toDataURL('image/png');
    a.click();
  }

  _saveMeta() {
    try { localStorage.setItem(GAME.storageMetaKey, JSON.stringify(this.meta)); } catch {}
  }

  _applyCosmetics() {
    const shipObj = SHIPS.find((s) => s.id === this.meta.ship) || SHIPS[0];
    this.player.setShip(this.meta.ship, shipObj.color);
    const theme = THEMES.find((t) => t.id === this.meta.theme) || THEMES[0];
    this.world.applyTheme(theme);
    document.documentElement.style.setProperty('--gold', theme.cssAccent);
    document.documentElement.style.setProperty('--bg', theme.cssBg);
    this.ui.startCredits.textContent = String(this.meta.credits);
    this.ui.hangarCreditsVal.textContent = String(this.meta.credits);
  }

  _renderHangar() {
    this.ui.hangarCreditsVal.textContent = String(this.meta.credits);
    this.ui.startCredits.textContent = String(this.meta.credits);

    this.ui.hangarShips.innerHTML = SHIPS.map((s) => {
      const unlocked = this.meta.unlockedShips.includes(s.id);
      const selected = this.meta.ship === s.id;
      const right = selected ? this._t('selected') : unlocked ? this._t('select') : `◆ ${s.cost}`;
      return `<button class="hangar-item ${selected ? 'selected' : ''}" data-ship="${s.id}">
        <span>${s.name} <span class="hangar-item-sub">· ${this._t('sh_' + s.id)}</span></span>
        <span class="hangar-item-cost">${right}</span>
      </button>`;
    }).join('');

    this.ui.hangarThemes.innerHTML = THEMES.map((tObj) => {
      const unlocked = this.meta.unlockedThemes.includes(tObj.id);
      const selected = this.meta.theme === tObj.id;
      const right = selected ? this._t('selected') : unlocked ? this._t('select') : `◆ ${tObj.cost}`;
      return `<button class="hangar-item ${selected ? 'selected' : ''}" data-theme="${tObj.id}">
        <span>${this._t('th_' + tObj.id)}</span>
        <span class="hangar-item-cost">${right}</span>
      </button>`;
    }).join('');

    this.ui.panelUpgrades.innerHTML = UPGRADES.map((u) => {
      const lv = this.meta.upgrades[u.id] || 0;
      const max = lv >= 3;
      const cost = max ? 0 : u.costs[lv];
      const pips = [0, 1, 2].map((i) => `<span class="upg-pip ${i < lv ? 'on' : ''}"></span>`).join('');
      return `<button class="hangar-item" data-upg="${u.id}">
        <div><div>${this._t('up_' + u.id + '_n')}</div><div class="hangar-item-sub">${this._t('up_' + u.id + '_d')}</div><div style="margin-top:4px">${pips}</div></div>
        <span class="hangar-item-cost">${max ? 'MAX' : `◆ ${cost}`}</span>
      </button>`;
    }).join('');

    const st = this.meta.stats;
    const loreHtml = SECTORS.slice(0, st.maxSector).map((s, idx) => `<div class="hangar-item-sub" style="padding:3px 0">${this._t('lore_' + idx)}</div>`).join('');
    const misHtml = MISSIONS.map((m) => {
      const done = (this.meta.missionsDone || []).includes(m.id);
      return `<div class="hangar-item ${done ? 'selected' : ''}" style="cursor:default">
        <div><div>${this._t('ms_' + m.id + '_n')}</div><div class="hangar-item-sub">${this._t('ms_' + m.id + '_d')}</div></div>
        <span class="hangar-item-cost">${done ? '✓' : `◆ ${m.reward}`}</span>
      </div>`;
    }).join('');
    const achHtml = ACHIEVEMENTS.map((a) => {
      const done = this.meta.achievements.includes(a.id);
      return `<div class="hangar-item ${done ? 'selected' : ''}" style="cursor:default">
        <div><div>${this._t('ac_' + a.id + '_n')}</div><div class="hangar-item-sub">${this._t('ac_' + a.id + '_d')}</div></div>
        <span class="hangar-item-cost">${done ? '✓' : `◆ ${a.reward}`}</span>
      </div>`;
    }).join('');
    const lbRows = this.leaderboard.remoteCache || this.leaderboard.getLocalBoard(this.bestScore, this.meta.ship);
    const lbHtml = lbRows.slice(0, 8).map((r, i) => `
      <div class="hangar-item ${r.isSelf ? 'selected' : ''}" style="cursor:default;padding:7px 2px">
        <span><span style="opacity:0.4;margin-right:8px">#${i + 1}</span>${r.callsign}</span>
        <span class="hangar-item-cost">${r.score.toLocaleString()}</span>
      </div>`).join('');
    this.ui.panelRecords.innerHTML = `
      <div class="go-stats" style="margin-bottom:14px">
        <div class="go-stat"><span class="go-stat-val">${Math.floor(st.totalDist)}m</span><span class="go-stat-lbl">${this._t('dist_lbl')}</span></div>
        <div class="go-stat"><span class="go-stat-val gold">${st.totalNm}</span><span class="go-stat-lbl">Near-Miss</span></div>
        <div class="go-stat"><span class="go-stat-val">${st.bosses}</span><span class="go-stat-lbl">Boss</span></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
        <span class="hangar-lbl" style="margin:0">${this._t('lb_lbl')}</span>
        <input id="lb-name-inp" type="text" maxlength="12" value="${this.leaderboard.callsign}" placeholder="${this._t('callsign_ph')}" style="background:none;border:none;border-bottom:1px solid rgba(255,255,255,0.2);color:var(--gold);font-size:10px;text-align:right;width:96px;outline:none;text-transform:uppercase;letter-spacing:0.12em" />
      </div>
      <div style="margin-bottom:14px">${lbHtml}</div>
      <div class="hangar-lbl">${this._t('missions_lbl')}</div>
      <div style="margin-bottom:14px">${misHtml}</div>
      <div class="hangar-lbl">${this._t('logs_lbl')}</div>
      <div style="margin-bottom:14px">${loreHtml}</div>
      <div class="hangar-lbl">${this._t('ach_lbl')}</div>
      ${achHtml}
    `;
    const nameInp = this.ui.panelRecords.querySelector('#lb-name-inp');
    if (nameInp) {
      nameInp.addEventListener('change', () => {
        this.leaderboard.setCallsign(nameInp.value);
        this._renderHangar();
      });
    }
    if (this.leaderboard.isOnlineEnabled() && !this._lbFetched) {
      this._lbFetched = true;
      this.leaderboard.fetchTop(this.bestScore, this.meta.ship).then(() => {
        if (!this.ui.screenHangar.classList.contains('hidden')) this._renderHangar();
      });
    }

    this.ui.panelUpgrades.querySelectorAll('[data-upg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const u = UPGRADES.find((x) => x.id === btn.dataset.upg);
        if (!u) return;
        const lv = this.meta.upgrades[u.id] || 0;
        if (lv >= 3 || this.meta.credits < u.costs[lv]) return;
        this.meta.credits -= u.costs[lv];
        this.meta.upgrades[u.id] = lv + 1;
        this._saveMeta();
        this._applyCosmetics();
        this._renderHangar();
      });
    });

    this.ui.hangarShips.querySelectorAll('[data-ship]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = SHIPS.find((x) => x.id === btn.dataset.ship);
        if (!s) return;
        if (!this.meta.unlockedShips.includes(s.id)) {
          if (this.meta.credits < s.cost) return;
          this.meta.credits -= s.cost;
          this.meta.unlockedShips.push(s.id);
        }
        this.meta.ship = s.id;
        this._saveMeta();
        this._applyCosmetics();
        this._renderHangar();
      });
    });

    this.ui.hangarThemes.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = THEMES.find((x) => x.id === btn.dataset.theme);
        if (!t) return;
        if (!this.meta.unlockedThemes.includes(t.id)) {
          if (this.meta.credits < t.cost) return;
          this.meta.credits -= t.cost;
          this.meta.unlockedThemes.push(t.id);
        }
        this.meta.theme = t.id;
        this._saveMeta();
        this._applyCosmetics();
        this._renderHangar();
      });
    });
  }

  _t(k) {
    const lang = I18N[this.settings.lang] ? this.settings.lang : 'tr';
    return I18N[lang][k] || I18N.tr[k] || k;
  }

  _applyLang() {
    document.documentElement.lang = this.settings.lang || 'tr';
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = this._t(el.dataset.i18n);
    });
    this._syncSettingsUI();
  }

  _loadSettings() {
    try {
      const parsed = JSON.parse(localStorage.getItem(GAME.storageSettingsKey) || '{}');
      return {
        lang: I18N[parsed.lang] ? parsed.lang : 'tr',
        sensitivity: Math.max(0.6, Math.min(1.6, Number(parsed.sensitivity) || 1.0)),
        quality: parsed.quality === 'perf' ? 'perf' : 'high',
        haptics: parsed.haptics !== false,
        shake: parsed.shake !== false,
        music: parsed.music !== false,
        sfx: parsed.sfx !== false,
      };
    } catch {
      return { lang: 'tr', sensitivity: 1.0, quality: 'high', haptics: true, shake: true, music: true, sfx: true };
    }
  }

  _saveSettings() {
    try {
      localStorage.setItem(GAME.storageSettingsKey, JSON.stringify(this.settings));
    } catch {}
  }

  _syncSettingsUI() {
    this.ui.setSens.value = String(this.settings.sensitivity);
    this.ui.setSensVal.textContent = `${this.settings.sensitivity.toFixed(1)}×`;
    this.ui.btnQualHigh.classList.toggle('active', this.settings.quality === 'high');
    this.ui.btnQualPerf.classList.toggle('active', this.settings.quality === 'perf');
    this.audio.setMusicMuted(!this.settings.music);
    this.audio.setSfxMuted(!this.settings.sfx);
    if (this.ui.btnMusic) this.ui.btnMusic.textContent = this.settings.music ? this._t('on') : this._t('off');
    if (this.ui.btnSfx) this.ui.btnSfx.textContent = this.settings.sfx ? this._t('on') : this._t('off');
    if (this.ui.btnHaptics) this.ui.btnHaptics.textContent = this.settings.haptics ? this._t('on') : this._t('off');
    if (this.ui.btnShake) this.ui.btnShake.textContent = this.settings.shake ? this._t('on') : this._t('off');
    if (this.ui.langSwitch) {
      this.ui.langSwitch.querySelectorAll('[data-lang]').forEach((b) => {
        b.classList.toggle('active', b.dataset.lang === this.settings.lang);
      });
    }
    this.renderer.shadowMap.enabled = this.settings.quality === 'high';
  }

  _computeBaseFov() {
    const w = Math.max(1, this.root.clientWidth || window.innerWidth);
    const h = Math.max(1, this.root.clientHeight || window.innerHeight);
    return w / h < 0.72 ? 68 : 60;
  }

  _resize() {
    const w = Math.max(1, this.root.clientWidth || window.innerWidth);
    const h = Math.max(1, this.root.clientHeight || window.innerHeight);
    this.baseFov = this._computeBaseFov();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.setSize(w, h);
  }

  _loadBestScore() {
    try {
      return Math.max(0, parseInt(localStorage.getItem(GAME.storageBestKey) || '0', 10) || 0);
    } catch {
      return 0;
    }
  }

  _saveBestScore(val) {
    try {
      localStorage.setItem(GAME.storageBestKey, String(val));
    } catch {}
  }

  _refreshStartBest() {
    if (this.bestScore > 0) {
      this.ui.startBestRow.classList.remove('hidden');
      this.ui.startBestVal.textContent = this.bestScore.toLocaleString('tr-TR');
    } else {
      this.ui.startBestRow.classList.add('hidden');
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => this._resize()).observe(this.root);
    }

    // Seamless Touch-and-Hold anywhere on the Title Screen launches straight into the run!
    this.ui.screenStart.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#btn-open-settings, #btn-open-hangar, #mode-switch')) return;
      this.audio.init();
      this.startGame(e);
    });

    this.ui.btnOpenHangar.addEventListener('click', (e) => {
      e.stopPropagation();
      this._renderHangar();
      this.ui.screenHangar.classList.remove('hidden');
    });

    this.ui.btnCloseHangar.addEventListener('click', () => {
      this.ui.screenHangar.classList.add('hidden');
    });

    const setHangarTab = (which) => {
      [this.ui.tabAtelier, this.ui.tabUpgrades, this.ui.tabRecords].forEach((t) => t.classList.remove('active'));
      [this.ui.panelAtelier, this.ui.panelUpgrades, this.ui.panelRecords].forEach((p) => p.classList.add('hidden'));
      if (which === 'atelier') { this.ui.tabAtelier.classList.add('active'); this.ui.panelAtelier.classList.remove('hidden'); }
      else if (which === 'upgrades') { this.ui.tabUpgrades.classList.add('active'); this.ui.panelUpgrades.classList.remove('hidden'); }
      else { this.ui.tabRecords.classList.add('active'); this.ui.panelRecords.classList.remove('hidden'); }
      this._renderHangar();
    };
    this.ui.tabAtelier.addEventListener('click', () => setHangarTab('atelier'));
    this.ui.tabUpgrades.addEventListener('click', () => setHangarTab('upgrades'));
    this.ui.tabRecords.addEventListener('click', () => setHangarTab('records'));

    this.ui.btnRewindNow.addEventListener('click', () => this._executeRewind());
    this.ui.btnRewindSkip.addEventListener('click', () => {
      this.ui.screenRewind.classList.add('hidden');
      this._beginCrash();
    });
    this.ui.btnShareCard.addEventListener('click', () => this._downloadShareCard());

    this.ui.btnRestart.addEventListener('click', () => {
      this.audio.init();
      this.startGame();
    });

    if (this.ui.btnMusic) {
      this.ui.btnMusic.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.init();
        this.settings.music = !this.settings.music;
        this._syncSettingsUI();
        this._saveSettings();
      });
    }
    if (this.ui.btnSfx) {
      this.ui.btnSfx.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.init();
        this.settings.sfx = !this.settings.sfx;
        this._syncSettingsUI();
        this._saveSettings();
      });
    }

    if (this.ui.btnHaptics) {
      this.ui.btnHaptics.addEventListener('click', (e) => {
        e.stopPropagation();
        this.settings.haptics = !this.settings.haptics;
        this._syncSettingsUI();
        this._saveSettings();
      });
    }
    if (this.ui.btnShake) {
      this.ui.btnShake.addEventListener('click', (e) => {
        e.stopPropagation();
        this.settings.shake = !this.settings.shake;
        this._syncSettingsUI();
        this._saveSettings();
      });
    }
    if (this.ui.langSwitch) {
      this.ui.langSwitch.querySelectorAll('[data-lang]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          this.settings.lang = b.dataset.lang;
          this._saveSettings();
          this._applyLang();
        });
      });
    }
    this._resetArmed = false;
    if (this.ui.btnResetData) {
      this.ui.btnResetData.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this._resetArmed) {
          this._resetArmed = true;
          this.ui.btnResetData.textContent = this._t('reset_confirm');
          return;
        }
        this._resetArmed = false;
        try {
          localStorage.removeItem(GAME.storageBestKey);
          localStorage.removeItem(GAME.storageMetaKey);
          localStorage.removeItem(GAME.storageGhostKey);
        } catch {}
        this.bestScore = 0;
        this.meta = this._loadMeta();
        this._applyCosmetics();
        this._refreshStartBest();
        this.ui.btnResetData.textContent = this._t('reset_data');
        this.closePause();
      });
    }

    this.ui.btnPause.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openPause('playing');
    });

    this.ui.btnOpenSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openPause('start');
    });

    this.ui.btnResume.addEventListener('click', () => this.closePause());
    this.ui.btnPauseRestart.addEventListener('click', () => {
      this.audio.init();
      this.ui.screenPause.classList.add('hidden');
      this.startGame();
    });

    this.ui.btnPauseMenu.addEventListener('click', () => this.returnToMenu());
    this.ui.btnGoMenu.addEventListener('click', () => this.returnToMenu());

    this.ui.setSens.addEventListener('input', (e) => {
      this.settings.sensitivity = parseFloat(e.target.value) || 1.0;
      this.ui.setSensVal.textContent = `${this.settings.sensitivity.toFixed(1)}×`;
      this._saveSettings();
    });

    this.ui.btnQualHigh.addEventListener('click', () => {
      this.settings.quality = 'high';
      this._syncSettingsUI();
      this._saveSettings();
    });

    this.ui.btnQualPerf.addEventListener('click', () => {
      this.settings.quality = 'perf';
      this._syncSettingsUI();
      this._saveSettings();
    });

    this.canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    window.addEventListener('pointermove', (e) => {
      if (this.state === 'start') {
        this.parallaxX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 1.4;
        this.parallaxY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.6;
      }
      this._onPointerMove(e);
    });
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerUp(e));
    // Prevent iOS Safari pull-to-refresh & rubber-band scroll during vertical swipes
    this.canvas.addEventListener('touchstart', () => this.audio.init(), { passive: true });
    this.canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === 'playing') this.openPause('playing');
        else if (this.state === 'paused') this.closePause();
        return;
      }
      if ((this.state === 'gameover' || this.state === 'start') && (e.code === 'Space' || e.code === 'Enter')) {
        this.audio.init();
        this.startGame();
        return;
      }
      if (this.state !== 'playing') return;

      this.keys.add(e.code);
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this._triggerJump();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this._triggerDash();
      }
    });

    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    window.addEventListener('blur', () => {
      this.pointerActive = false;
      this.activePointerId = null;
      this.keys.clear();
      if (this.state === 'playing') this.openPause('playing');
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.openPause('playing');
    });
  }

  openPause(origin) {
    this.pauseOrigin = origin;
    this.pointerActive = false;
    this.activePointerId = null;
    this.keys.clear();

    this._resetArmed = false;
    if (this.ui.btnResetData) this.ui.btnResetData.textContent = this._t('reset_data');
    if (origin === 'playing') {
      this.state = 'paused';
      this.ui.pauseTitle.textContent = this._t('paused');
      this.ui.btnResumeLabel.textContent = this._t('resume');
      this.ui.pauseLinks.classList.remove('hidden');
      if (this.ui.btnResetData) this.ui.btnResetData.classList.add('hidden');
      this.audio.setPlaying(false);
    } else {
      this.ui.pauseTitle.textContent = this._t('settings');
      this.ui.btnResumeLabel.textContent = this._t('close');
      this.ui.pauseLinks.classList.add('hidden');
      if (this.ui.btnResetData) this.ui.btnResetData.classList.remove('hidden');
    }
    this.ui.screenPause.classList.remove('hidden');
  }

  returnToMenu() {
    this.state = 'start';
    this.stasisActive = false;
    this.audio.setPlaying(false);
    this.boss.reset();
    this.obstacles.reset();
    this.particles.clear();
    this.player.reset();
    if (this.meta.ship === 'monolith') this.player.setShield(true);
    this.root.classList.remove('in-stasis');
    this.ui.hud.classList.add('hidden');
    this.ui.screenPause.classList.add('hidden');
    this.ui.screenGameOver.classList.add('hidden');
    this.ui.stasisOverlay.classList.remove('active', 'critical');
    this.ui.screenStart.classList.remove('hidden', 'fade-away');
    this._refreshStartBest();
    this._applyCosmetics();
  }

  closePause() {
    this.ui.screenPause.classList.add('hidden');
    if (this.pauseOrigin === 'playing') {
      this.state = 'playing';
      this.launchGrace = 0.45;
      this.lastFrameTime = performance.now();
      this.audio.setPlaying(true);
    }
  }

  _onPointerDown(e) {
    if (this.state !== 'playing') return;
    this.audio.init();

    // Pro mobile control: tapping with a 2nd finger while steering triggers Jump!
    if (this.pointerActive && this.activePointerId !== null && e.pointerId !== this.activePointerId) {
      this._triggerJump();
      return;
    }

    this.activePointerId = e.pointerId;
    try { this.canvas.setPointerCapture(e.pointerId); } catch {}
    this.pointerActive = true;
    this.launchGrace = 0;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.flickAccumX = 0;
    this.flickAccumY = 0;
    this.flickWindowStart = performance.now();

    const now = performance.now();
    if (now - this.lastTapTime <= PLAYER.doubleTapMs) {
      this._triggerJump();
      this.lastTapTime = 0;
    } else {
      this.lastTapTime = now;
    }
  }

  _onPointerMove(e) {
    if (this.state !== 'playing' || !this.pointerActive) return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

    const now = performance.now();
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    // One-handed thumb-zone steering sensitivity
    const frameW = Math.max(240, this.root.clientWidth || window.innerWidth);
    const dir = this.inverted ? -1 : 1;
    const sensitivity = ((TRACK.width * 1.38) / frameW) * this.settings.sensitivity * dir;
    this.player.nudgeTargetX(dx * sensitivity);

    // Continuous mid-hold vertical flick detection (works even after holding thumb for 30s!)
    if (now - this.flickWindowStart > 160) {
      this.flickAccumX = dx;
      this.flickAccumY = dy;
      this.flickWindowStart = now;
    } else {
      this.flickAccumX += dx;
      this.flickAccumY += dy;
    }

    if (now >= this.gestureCooldownUntil && Math.abs(this.flickAccumY) > Math.abs(this.flickAccumX) * 1.1) {
      if (this.flickAccumY < -PLAYER.swipeUpThresholdPx) {
        this.gestureCooldownUntil = now + 320;
        this.flickAccumY = 0;
        this._triggerJump();
      } else if (this.flickAccumY > PLAYER.swipeDownThresholdPx) {
        this.gestureCooldownUntil = now + 340;
        this.flickAccumY = 0;
        this._triggerDash();
      }
    }
  }

  _onPointerUp(e) {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    try { this.canvas.releasePointerCapture(e.pointerId); } catch {}
    this.pointerActive = false;
    this.activePointerId = null;
  }

  _triggerJump() {
    if (this.player.requestJump()) this.audio.playJump();
  }

  _vibe(pattern) {
    if (this.settings.haptics && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch {}
    }
  }

  _triggerDash() {
    const cost = this._getDashCost();
    if (this.stasisEnergy < cost) return;
    const dur = this.meta.ship === 'apex' ? 0.34 : GAME.dashDuration;
    if (this.player.triggerDash(dur)) {
      this.stasisEnergy = Math.max(0, this.stasisEnergy - cost);
      this.speedSurgeTimer = 0.28;
      this.fovPunch = 5.5;
      this._flash('ice');
      this.audio.playDash();
    }
  }

  startGame(launchPointerEvent = null) {
    this.state = 'playing';
    this.score = 0;
    this.distance = 0;
    this.speed = GAME.baseSpeed;
    this.timeScale = GAME.normalTimeScale;
    this.stasisEnergy = 100;
    this.stasisActive = false;
    this.lastStasisExitTime = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.nearMissCount = 0;
    this.sectorIndex = 0;
    this.gameTime = 0;
    this.launchGrace = launchPointerEvent ? 0.25 : 0.85;
    this.hintShownTime = 4.2;
    this.hitStopTimer = 0;
    this.fovPunch = 0;
    this.cameraDip = 0;
    this.cameraShake = 0;
    this.crashTimer = 0;
    this.speedSurgeTimer = 0;
    this.rewindsLeft = this.meta.ship === 'chronos' ? 2 : 1;
    this.rewindBuffer = [];
    this.rewindAcc = 0;
    this.inverted = false;
    this.invertTimer = 0;
    this.camFlip = 0;
    this.usedStasisThisRun = false;
    this.phasesThisRun = 0;
    this.crystalsThisRun = 0;
    this.boostsThisRun = 0;
    this.runCredits = 0;
    this.echoLife = 0;
    this.parallaxX = 0;
    this.parallaxY = 0;
    this.onboardStep = this.meta.onboarded ? 99 : 0;
    this.blackoutTimer = 0;
    this.blackoutDim = 0;
    this.nextBlackoutDist = 420;
    this.ui.screenRewind.classList.add('hidden');
    this.ui.speedLines.style.opacity = '0';
    this.ui.bossHud.classList.add('hidden');

    if (launchPointerEvent) {
      this.pointerActive = true;
      this.activePointerId = launchPointerEvent.pointerId;
      this.lastPointerX = launchPointerEvent.clientX;
      this.lastPointerY = launchPointerEvent.clientY;
      this.flickAccumX = 0;
      this.flickAccumY = 0;
      this.flickWindowStart = performance.now();
    } else {
      this.pointerActive = false;
      this.activePointerId = null;
    }
    this.keys.clear();

    this.world.setSector(SECTORS[0]);
    this._applyCosmetics();
    this.obstacles.setRng(this.dailyMode ? createSeededRng(getTodaySeed()) : Math.random);
    this.player.reset();
    if (this.meta.ship === 'monolith') this.player.setShield(true);
    this.obstacles.reset();
    this.boss.reset();
    this.ghost.reset();
    this.particles.clear();
    this.nextBossDist = GAME.bossIntervalDist;

    this.root.classList.remove('in-stasis');
    this.ui.screenStart.classList.add('fade-away');
    setTimeout(() => {
      if (this.state !== 'start') this.ui.screenStart.classList.add('hidden');
    }, 420);

    this.ui.screenPause.classList.add('hidden');
    this.ui.screenGameOver.classList.add('hidden');
    this.ui.hud.classList.remove('hidden');
    this.ui.stasisOverlay.classList.remove('active', 'critical');
    this.ui.feedbackLayer.innerHTML = '';

    this.audio.setPlaying(true);
    this._updateHud();
  }

  _showSectorBanner(idx) {
    const sec = SECTORS[idx];
    this.ui.sectorNum.textContent = ROMAN[idx] || String(idx + 1);
    this.ui.sectorName.textContent = sec.sub;
    this.ui.sectorLore.textContent = sec.lore || '';
    this.ui.sectorBanner.classList.remove('hidden');
    this.ui.sectorBanner.style.animation = 'none';
    void this.ui.sectorBanner.offsetWidth;
    this.ui.sectorBanner.style.animation = '';
    clearTimeout(this._sectorBannerTimeout);
    this._sectorBannerTimeout = setTimeout(() => {
      this.ui.sectorBanner.classList.add('hidden');
    }, 2400);
  }

  _spawnKineticPop(text, isPerfect = false) {
    while (this.ui.feedbackLayer.children.length >= 2) {
      this.ui.feedbackLayer.firstChild.remove();
    }
    const el = document.createElement('div');
    el.className = `kinetic-pop ${isPerfect ? 'perfect' : ''}`;
    el.textContent = text;
    this.ui.feedbackLayer.appendChild(el);
    setTimeout(() => el.remove(), 780);
  }

  _triggerNearMiss(pos) {
    this.nearMissCount++;
    this.meta.stats.totalNm++;
    this._checkMission('m_nearmiss', this.nearMissCount);
    this.combo = Math.min(20, this.combo + 1);
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboTimer = GAME.comboTimeout;

    const isPerfect = !this.stasisActive && (performance.now() - this.lastStasisExitTime) <= GAME.perfectPhaseWindowMs;
    if (isPerfect) this.speedSurgeTimer = 0.6;

    this.stasisEnergy = Math.min(100, this.stasisEnergy + GAME.nearMissEnergyGain + (isPerfect ? 10 : 0));
    const bonus = GAME.nearMissBonusBase * this.combo * (isPerfect ? 2 : 1);
    this.score += bonus;

    // Diegetic 3D shock-ring + Hit-Stop + FOV Punch + Sparks
    this.player.triggerNearMissRing();
    this.hitStopTimer = GAME.hitStopDuration;
    this.fovPunch = isPerfect ? 4.8 : 2.8;
    this.particles.spawnNearMissSparks(pos.x, pos.y, pos.z);
    this.cameraShake = Math.max(this.cameraShake, isPerfect ? 0.22 : 0.14);
    this._flash(isPerfect ? 'ice' : 'gold');
    this.audio.playNearMiss(this.combo, isPerfect);

    this._vibe(isPerfect ? [16, 18, 22] : 16);

    if (this.combo >= GAME.overdriveComboThreshold && !this.player.hasShield) {
      this.player.setShield(true);
      this.audio.playOverdrive();
    }
  }

  _executeRewind() {
    if (this.rewindsLeft <= 0) return;
    this.rewindsLeft--;
    this.ui.screenRewind.classList.add('hidden');
    this.rewindSnap = this.rewindBuffer.length > 0 ? this.rewindBuffer[0] : null;
    this.state = 'rewinding';
    this.rewindAnim = 0.65;
    this.audio.playRewind();
    this._flash('ice');
  }

  _beginCrash() {
    this.state = 'crashing';
    this.crashTimer = 0.68;
    this.stasisActive = false;
    this.root.classList.remove('in-stasis');
    this.ui.stasisOverlay.classList.remove('active', 'critical');
    this.audio.setPlaying(false);
    this.audio.playCrash();

    this.player.hideOnCrash();
    this.particles.spawnCrashExplosion(this.player.x, this.player.y, 0);
    this.cameraShake = 0.72;
    this._flash('crimson');
    this._vibe([45, 30, 80]);
  }

  _handleCollision() {
    if (this.player.hasShield) {
      this.player.consumeShield();
      this.hitStopTimer = 0.06;
      this.cameraShake = 0.42;
      this.fovPunch = 6.0;
      this.particles.spawnNearMissSparks(this.player.x, this.player.y, 0);
      this._flash('ice');
      this.audio.playShieldBreak();
      this._vibe([28, 20, 36]);
      return;
    }

    if (this.rewindsLeft > 0 && this.rewindBuffer.length >= 2) {
      this.state = 'rewind_prompt';
      this.pointerActive = false;
      this.keys.clear();
      this.audio.setPlaying(false);
      this.cameraShake = 0.4;
      this._flash('crimson');
      this.ui.screenRewind.classList.remove('hidden');
      return;
    }

    this._beginCrash();
  }

  _finalizeGameOver() {
    this.state = 'gameover';
    this.meta.stats.totalDist += Math.floor(this.distance);
    this.ui.speedLines.style.opacity = '0';
    this.ui.bossHud.classList.add('hidden');
    const finalScore = Math.floor(this.score);
    const isNewBest = finalScore > this.bestScore;
    if (isNewBest) {
      this.bestScore = finalScore;
      this.meta.credits += 5;
      this.runCredits = (this.runCredits || 0) + 5;
      this._saveBestScore(this.bestScore);
      this.ghost.saveIfBest();
      this.leaderboard.submitScore(finalScore, this.meta.ship).then(() => {
        this.leaderboard.remoteCache = null;
        this._lbFetched = false;
      });
      this._refreshStartBest();
    }
    this._saveMeta();
    this._applyCosmetics();

    this.ui.goScore.textContent = finalScore.toLocaleString();
    this.ui.goBest.textContent = this.bestScore.toLocaleString();
    if (this.ui.goEarned) {
      this.ui.goEarned.textContent = `+${this.runCredits || 0} ◆`;
      this.ui.goEarned.classList.toggle('hidden', !(this.runCredits > 0));
    }
    this.ui.goNearMiss.textContent = String(this.nearMissCount);
    this.ui.goCombo.textContent = `×${this.maxCombo}`;
    this.ui.goNewBest.classList.toggle('hidden', !isNewBest);

    this.ui.hud.classList.add('hidden');
    this.ui.screenGameOver.classList.remove('hidden');
  }

  _flash(kind) {
    const cls = kind === 'crimson' ? 'flash-crimson' : kind === 'ice' ? 'flash-ice' : 'flash-gold';
    this.ui.flashOverlay.classList.remove('flash-crimson', 'flash-gold', 'flash-ice');
    void this.ui.flashOverlay.offsetWidth;
    this.ui.flashOverlay.classList.add(cls);
    setTimeout(() => this.ui.flashOverlay.classList.remove(cls), 200);
  }

  _updateHud() {
    this.ui.score.textContent = Math.floor(this.score).toLocaleString('tr-TR');

    const pct = Math.max(0, Math.min(100, this.stasisEnergy));
    this.ui.energyFill.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
    this.ui.energyFill.classList.toggle('low', pct < 22);
  }

  _renderScene() {
    if (this.settings.quality === 'high' && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  _loop(now) {
    requestAnimationFrame(this._loop);

    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.realElapsed += rawDt;

    if (this.state === 'paused' || this.state === 'rewind_prompt') {
      this._renderScene();
      return;
    }

    if (this.state === 'rewinding') {
      this.rewindAnim -= rawDt;
      const revDz = this.speed * rawDt * 1.45;
      this.distance = Math.max(0, this.distance - revDz);
      this.obstacles.pushBack(revDz);
      this._renderScene();
      if (this.rewindAnim <= 0) {
        if (this.rewindSnap) {
          this.player.x = this.rewindSnap.x;
          this.player.targetX = this.rewindSnap.x;
          this.player.y = PLAYER.baseY;
          this.player.vy = 0;
          this.player.isGrounded = true;
        }
        this.player.invulnTimer = 1.2;
        this.stasisEnergy = Math.max(this.stasisEnergy, 65);
        this.launchGrace = 0.65;
        this.state = 'playing';
        this.audio.setPlaying(true);
        this._spawnKineticPop('ZAMAN GERİ SARILDI', true);
      }
      return;
    }

    if (this.state === 'start') {
      const attractSpeed = 18;
      this.world.update(attractSpeed, rawDt, this.realElapsed, rawDt, 0.15, 1, this.player, 0);
      this.player.update(rawDt, rawDt, 1.0, this.realElapsed, true);
      this.particles.update(attractSpeed, rawDt, rawDt);
      this._updateCamera(rawDt, 1.0, true);
      this.audio.update(1.0, rawDt);
      this._renderScene();
      return;
    }

    if (this.state === 'crashing') {
      this.crashTimer -= rawDt;
      const slowDt = rawDt * 0.22;
      this.world.update(this.speed * 0.4, slowDt, this.gameTime, rawDt, 0, 1, this.player, 0);
      this.particles.update(10, slowDt * 1.4, rawDt);
      this._updateCamera(rawDt, 0.25, false, true);
      this.audio.update(1.0, rawDt);
      this._renderScene();
      if (this.crashTimer <= 0) this._finalizeGameOver();
      return;
    }

    if (this.state === 'gameover') {
      this.particles.update(5, rawDt * 0.35, rawDt);
      this.world.update(4, rawDt * 0.2, this.realElapsed, rawDt, 0, 1, this.player, 0);
      this._updateCamera(rawDt, 1.0, false);
      this.audio.update(1.0, rawDt);
      this._renderScene();
      return;
    }

    // ==================== PLAYING STATE ====================
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      this._updateCamera(rawDt, this.timeScale, false);
      this._renderScene();
      return;
    }

    const steerLeft = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const steerRight = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    const keyboardActive =
      steerLeft || steerRight || this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.keys.has('Space');

    const dir = this.inverted ? -1 : 1;
    if (steerLeft) this.player.nudgeTargetX(-10.5 * dir * this.settings.sensitivity * rawDt);
    if (steerRight) this.player.nudgeTargetX(10.5 * dir * this.settings.sensitivity * rawDt);

    if (this.launchGrace > 0) this.launchGrace = Math.max(0, this.launchGrace - rawDt);
    if (this.speedSurgeTimer > 0) this.speedSurgeTimer = Math.max(0, this.speedSurgeTimer - rawDt);

    const prevStasis = this.stasisActive;
    const isHolding = this.pointerActive || keyboardActive || this.launchGrace > 0;
    const wantsStasis = !isHolding && this.stasisEnergy > 0.5;

    if (wantsStasis) {
      this.stasisEnergy = Math.max(0, this.stasisEnergy - this._getDrainRate() * rawDt);
      this.stasisActive = this.stasisEnergy > 0;
      if (this.stasisActive) this.usedStasisThisRun = true;
    } else {
      this.stasisActive = false;
    }

    if (prevStasis && !this.stasisActive) {
      this.lastStasisExitTime = performance.now();
      this.echoLife = 1.1;
      // 3D Time-Resume Shockwave Ring expanding from vessel
      this.player.triggerNearMissRing();
      this.particles.spawnNearMissSparks(this.player.x, this.player.y, 0);
    }
    if (this.echoLife > 0) this.echoLife = Math.max(0, this.echoLife - rawDt);

    this.audio.playStasisTransition(this.stasisActive);
    this.root.classList.toggle('in-stasis', this.stasisActive);
    this.ui.stasisOverlay.classList.toggle('active', this.stasisActive);
    this.ui.stasisOverlay.classList.toggle('critical', this.stasisActive && this.stasisEnergy < 22);

    const targetTimeScale = this.stasisActive ? GAME.stasisTimeScale : GAME.normalTimeScale;
    this.timeScale += (targetTimeScale - this.timeScale) * (1 - Math.exp(-18 * rawDt));

    const gameDt = rawDt * this.timeScale;
    this.gameTime += gameDt;

    const surgeBoost = this.speedSurgeTimer > 0 ? 7.0 : 0;
    this.speed = Math.min(GAME.maxSpeed, GAME.baseSpeed + this.gameTime * GAME.speedRampPerSec) + surgeBoost;
    const difficulty = Math.min(1, this.distance / 1700);

    const stepDist = this.speed * gameDt;
    this.distance += stepDist;
    this.score += stepDist * (1.2 + (this.combo - 1) * 0.38);

    this.ui.speedLines.style.opacity = this.speed > 44 && !this.stasisActive ? String(Math.min(0.85, (this.speed - 44) / 18)) : '0';

    if (this.onboardStep === 0 && this.distance >= 22) { this.onboardStep = 1; this._spawnKineticPop('BIRAK VE ZAMANI DONDUR'); }
    else if (this.onboardStep === 1 && this.distance >= 72) { this.onboardStep = 2; this._spawnKineticPop('YUKARI KAYDIR · ZIPLA'); }
    else if (this.onboardStep === 2 && this.distance >= 130) { this.onboardStep = 3; this.meta.onboarded = true; this._saveMeta(); this._spawnKineticPop('AŞAĞI KAYDIR · FAZ ATILIMI'); }

    if (this.blackoutTimer <= 0 && this.distance >= this.nextBlackoutDist) {
      this.nextBlackoutDist += 420;
      this.blackoutTimer = 7.5;
      this._spawnKineticPop('ELEKTRİK KESİNTİSİ', true);
    }
    if (this.blackoutTimer > 0) this.blackoutTimer -= gameDt;
    this.blackoutDim += ((this.blackoutTimer > 0 ? 0.88 : 0) - this.blackoutDim) * Math.min(1, rawDt * 3.5);

    if (this.inverted) {
      this.invertTimer -= gameDt;
      if (this.invertTimer <= 0) {
        this.inverted = false;
        this.audio.playInvert();
        this._spawnKineticPop('NORMALE DÖNÜLDÜ');
      }
    }
    this.camFlip += ((this.inverted ? Math.PI : 0) - this.camFlip) * Math.min(1, rawDt * 5.2);

    if (!this.usedStasisThisRun && this.distance >= 250) {
      this._unlockAchievement('iron_will');
    }

    this.rewindAcc += gameDt;
    if (this.rewindAcc >= 0.25) {
      this.rewindAcc = 0;
      this.rewindBuffer.push({ x: this.player.x, dist: this.distance });
      if (this.rewindBuffer.length > 7) this.rewindBuffer.shift();
    }

    // Sector Transitions
    for (let s = SECTORS.length - 1; s >= 0; s--) {
      if (this.distance >= SECTORS[s].minDist) {
        if (s > this.sectorIndex) {
          this.sectorIndex = s;
          this.meta.stats.maxSector = Math.max(this.meta.stats.maxSector, s + 1);
          this._saveMeta();
          this.world.setSector(SECTORS[s]);
          this._showSectorBanner(s);
          this.audio.playSectorTransition();
        }
        break;
      }
    }

    if (this.combo > 1) {
      this.comboTimer -= gameDt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    if (this.hintShownTime > 0) {
      this.hintShownTime -= rawDt;
      if (this.hintShownTime <= 0) this.ui.hint.classList.add('fade-out');
    }

    const stasisBlend = Math.max(0, Math.min(1, (1 - this.timeScale) / 0.95));
    this.world.update(this.speed, gameDt, this.gameTime, rawDt, this.audio.beatPulse, this.combo, this.player, stasisBlend, this.blackoutDim, this.sectorIndex);
    const { jumpedFromBuffer } = this.player.update(gameDt, rawDt, this.timeScale, this.realElapsed, false);
    if (jumpedFromBuffer) this.audio.playJump();
    if (this.player.justLanded) this.cameraDip = 0.25;

    this.particles.update(this.speed, gameDt, rawDt);
    this.ghost.update(this.gameTime, this.distance, this.player, gameDt);

    if (!this.boss.active && this.distance >= this.nextBossDist) {
      this.nextBossDist += GAME.bossIntervalDist;
      this.bossMaxSalvos = 3 + Math.min(2, this.sectorIndex);
      this.boss.start(this.bossMaxSalvos);
      this._renderBossPips();
      this._spawnKineticPop('MONOLİT GÖZÜ', true);
    }

    const bossRes = this.boss.update(gameDt, rawDt, this.player);
    if (this.boss.active) this._renderBossPips();
    if (bossRes.beamFired) this.audio.playBossBeam();
    if (bossRes.phased) {
      this.score += 350;
      this.stasisEnergy = Math.min(100, this.stasisEnergy + 18);
      this._spawnKineticPop('FAZ GEÇİŞİ +350', true);
      this.audio.playNearMiss(this.combo, true);
    }
    if (bossRes.nearMiss) this._triggerNearMiss({ x: this.player.x, y: this.player.y, z: 0 });
    if (bossRes.defeated) {
      this.score += 1500;
      this.stasisEnergy = 100;
      this.meta.credits += 5;
      this.meta.stats.bosses++;
      this._saveMeta();
      this._applyCosmetics();
      this._renderBossPips();
      this._unlockAchievement('boss_slayer');
      this.particles.spawnNearMissSparks(this.boss.x, 4, -18);
      this._flash('gold');
      this.audio.playOverdrive();
      this._spawnKineticPop('DRON BERTARAF +1500', true);
    }

    const nmMargin = this.meta.ship === 'valkyrie' ? GAME.nearMissMargin * 1.2 : GAME.nearMissMargin;
    const { collided, phasedThrough, shatteredCrystal, invertedGate, hitBoostRing, hitJumpPad, nearMisses, collectedShards } = this.obstacles.update(
      this.speed,
      gameDt,
      this.gameTime,
      difficulty,
      this.player,
      this._getMagnetRadius(),
      nmMargin
    );

    if (hitBoostRing) {
      this.boostsThisRun++;
      this._checkMission('m_boost', this.boostsThisRun);
      this.speedSurgeTimer = Math.max(this.speedSurgeTimer, 1.5);
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 1.35);
      this.stasisEnergy = Math.min(100, this.stasisEnergy + 25);
      this.score += 300 * this.combo;
      this.fovPunch = 5.5;
      this._flash('gold');
      this.particles.spawnNearMissSparks(this.player.x, this.player.y, 0);
      this.audio.playOverdrive();
    }

    if (hitJumpPad) {
      this.boostsThisRun++;
      this._checkMission('m_boost', this.boostsThisRun);
      this.player.vy = 21.2;
      this.player.isGrounded = false;
      this.score += 180 * this.combo;
      this.stasisEnergy = Math.min(100, this.stasisEnergy + 10);
      this.fovPunch = 3.6;
      this._flash('gold');
      this.particles.spawnNearMissSparks(this.player.x, 0.2, 0);
      this.audio.playJump();
    }

    if (invertedGate) {
      this.inverted = !this.inverted;
      this.invertTimer = this.inverted ? 11 : 0;
      this.audio.playInvert();
      this._flash('ice');
      this._spawnKineticPop(this.inverted ? 'TERS EVREN 180°' : 'NORMALE DÖNÜLDÜ', true);
      if (this.inverted) this._unlockAchievement('inverted');
    }

    if (shatteredCrystal) {
      this.crystalsThisRun++;
      this.meta.totalCrystals = (this.meta.totalCrystals || 0) + 1;
      this._checkMission('m_crystals', this.crystalsThisRun);
      this._saveMeta();
      const mult = this.player.dashTimer > 0 ? 2 : 1;
      const pts = 220 * this.combo * mult;
      this.score += pts;
      this.stasisEnergy = Math.min(100, this.stasisEnergy + 15);
      this.hitStopTimer = 0.038;
      this.fovPunch = 3.6;
      this.cameraShake = 0.22;
      this.particles.spawnNearMissSparks(this.player.x, this.player.y, 0.2);
      this._flash('ice');
      this.audio.playGlassShatter();
      this._spawnKineticPop(`KRİSTAL +${pts}`, mult > 1);
      if (this.meta.totalCrystals >= 5) this._unlockAchievement('glass_breaker');
    }

    if (phasedThrough) {
      this.phasesThisRun++;
      if (this.phasesThisRun >= 3) this._unlockAchievement('phase_master');
      this.score += 300;
      this.stasisEnergy = Math.min(100, this.stasisEnergy + 15);
      this._spawnKineticPop('FAZ GEÇİŞİ +300', true);
      this.audio.playNearMiss(this.combo, true);
    }

    for (let i = 0; i < collectedShards.length; i++) {
      const sh = collectedShards[i];
      this.meta.credits += 1;
      this.runCredits = (this.runCredits || 0) + 1;
      this.stasisEnergy = Math.min(100, this.stasisEnergy + GAME.shardEnergyGain);
      const pts = 120 * this.combo * (this.meta.ship === 'ronin' ? 2 : 1);
      this.score += pts;
      this.particles.spawnNearMissSparks(sh.x, sh.y, sh.z);
      this.audio.playShard();
      this._spawnKineticPop(`+${pts}`);
    }

    if (collided || bossRes.hit) {
      this._handleCollision();
    } else if (nearMisses.length > 0) {
      for (let i = 0; i < nearMisses.length; i++) {
        this._triggerNearMiss(nearMisses[i]);
      }
    }

    this._updateCamera(rawDt, this.timeScale, false);
    this.audio.update(this.timeScale, rawDt, {
      combo: this.combo,
      sector: this.sectorIndex + 1,
      stasisEnergy: this.stasisEnergy,
      stasisActive: this.stasisActive,
      bossActive: this.boss.active,
    });
    this._updateHud();
    this._renderScene();
  }

  _updateCamera(rawDt, timeScale, attractMode, crashOrbit = false) {
    const stasisBlend = Math.max(0, Math.min(1, (1 - timeScale) / 0.95));

    if (this.fovPunch > 0.01) this.fovPunch = Math.max(0, this.fovPunch - rawDt * 18);
    if (this.cameraDip > 0.005) this.cameraDip = Math.max(0, this.cameraDip - rawDt * 2.2);

    const speedFov = Math.max(0, (this.speed - GAME.baseSpeed) * 0.14);
    const surgeFov = this.speedSurgeTimer > 0 ? 3.5 : 0;
    const targetFov = attractMode ? 52 : (this.baseFov + stasisBlend * 7.2 + speedFov + this.fovPunch + surgeFov);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, rawDt * 6.5);
    this.camera.updateProjectionMatrix();

    let targetCamX, targetCamY, targetCamZ;
    let lookX, lookY, lookZ;

    const marketOpen = this.ui.screenHangar && !this.ui.screenHangar.classList.contains('hidden');
    if (marketOpen) {
      // 3D Showroom Orbit Camera focused closely on the selected vessel
      const orbitAngle = this.realElapsed * 0.55;
      targetCamX = this.player.x + Math.sin(orbitAngle) * 2.65;
      targetCamY = this.player.y + 1.05;
      targetCamZ = Math.cos(orbitAngle) * 2.65;
      lookX = this.player.x;
      lookY = this.player.y - 0.12;
      lookZ = 0;
    } else if (attractMode) {
      // Dramatic cinematic hero side-angle with live 3D parallax
      targetCamX = this.player.x + 2.35 + Math.sin(this.realElapsed * 0.35) * 0.35 + this.parallaxX;
      targetCamY = 1.85 + this.parallaxY;
      targetCamZ = 4.4;
      lookX = this.player.x * 0.5;
      lookY = 0.95;
      lookZ = -6.0;
    } else {
      targetCamX = this.player.x * 0.56;
      targetCamY = 4.1 + stasisBlend * 0.65 + (this.player.y - PLAYER.baseY) * 0.24 - this.cameraDip;
      targetCamZ = 8.0 + stasisBlend * 1.45;
      lookX = this.player.x * 0.38;
      lookY = 1.32 + (this.player.y - PLAYER.baseY) * 0.14;
      lookZ = -16.0;
    }

    if (crashOrbit) {
      const orbit = (0.68 - this.crashTimer) * 2.2;
      targetCamX += Math.sin(orbit) * 2.2;
      targetCamY += 0.9;
      targetCamZ += 1.4;
    }

    const camLerp = 1 - Math.exp(-(attractMode ? 4.5 : 8.5) * rawDt);
    this.camera.position.x += (targetCamX - this.camera.position.x) * camLerp;
    this.camera.position.y += (targetCamY - this.camera.position.y) * camLerp;
    this.camera.position.z += (targetCamZ - this.camera.position.z) * camLerp;

    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraShake > 0.001) {
      if (this.settings.shake) {
        shakeX = (Math.random() - 0.5) * this.cameraShake;
        shakeY = (Math.random() - 0.5) * this.cameraShake;
      }
      this.cameraShake = Math.max(0, this.cameraShake - rawDt * 2.3);
    }

    this.camera.position.x += shakeX;
    this.camera.position.y += shakeY;

    this.camera.lookAt(lookX, lookY, lookZ);

    const targetRoll = (attractMode ? 0.03 : Math.max(-0.085, Math.min(0.085, -this.player.lateralVelocity * 0.0065))) + this.camFlip;
    this.camera.rotation.z += (targetRoll - this.camera.rotation.z) * Math.min(1, rawDt * 10);
  }
}
