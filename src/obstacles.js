import * as THREE from 'three';
import { COLORS, GAME, PLAYER, TRACK } from './config.js';

function boxDistanceXY(axMin, axMax, ayMin, ayMax, bxMin, bxMax, byMin, byMax) {
  const dx = Math.max(0, bxMin - axMax, axMin - bxMax);
  const dy = Math.max(0, byMin - ayMax, ayMin - byMax);
  return Math.hypot(dx, dy);
}

/**
 * Procedural + Choreographed Set-Piece Obstacle Manager.
 * Features hand-crafted pattern chunks (Laser Tunnel, Jump & Freeze, Slalom Chain, Laser Cage),
 * object pooling, fair hitboxes, millimeter Near-Miss tracking, and nearest-laser proximity reporting.
 */
export class ObstacleManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.active = [];
    this.pools = {
      low_barrier: [],
      high_wall: [],
      laser_h: [],
      laser_v: [],
      closing_doors: [],
      falling_block: [],
      crystal_wall: [],
      invert_gate: [],
      boost_ring: [],
      jump_pad: [],
      floor_gap: [],
    };
    this.shards = [];
    this.shardPool = [];
    this.rng = Math.random;

    this.nextSpawnZ = -46;
    this.spawnCount = 0;
    this.recentPatterns = [];

    this._initSharedMaterials();
    this._prewarmPools();
  }

  setRng(fn) {
    this.rng = fn || Math.random;
  }

  _initSharedMaterials() {
    this.matMonolith = new THREE.MeshStandardMaterial({
      color: 0x161720,
      roughness: 0.36,
      metalness: 0.76,
      envMapIntensity: 1.3,
    });

    this.matDoor = new THREE.MeshStandardMaterial({
      color: 0x12131a,
      roughness: 0.28,
      metalness: 0.84,
      envMapIntensity: 1.4,
    });

    this.matCrimsonTrim = new THREE.MeshBasicMaterial({ color: COLORS.crimson });
    this.matAmberWarn = new THREE.MeshBasicMaterial({ color: COLORS.amber });
    this.matLaserCore = new THREE.MeshBasicMaterial({ color: 0xfff4f6 });
    // Custom GLSL Animated Crimson Plasma Laser Shader
    this.matLaserGlow = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float pulse = 0.8 + 0.2 * sin(vUv.y * 28.0 - uTime * 16.0);
          float edge = sin(vUv.x * 3.14159);
          vec3 col = mix(vec3(1.0, 0.12, 0.26), vec3(1.0, 0.72, 0.78), pow(edge, 3.0) * pulse);
          gl_FragColor = vec4(col, (0.55 + 0.35 * pulse) * edge);
        }
      `,
    });
    this.matLaserHalo = new THREE.MeshBasicMaterial({
      color: COLORS.crimson,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.matFloorGlow = new THREE.MeshBasicMaterial({
      color: COLORS.crimson,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  _prewarmPools() {
    const counts = { low_barrier: 8, high_wall: 12, laser_h: 8, laser_v: 6, closing_doors: 6, falling_block: 6, crystal_wall: 5, invert_gate: 3, boost_ring: 4, jump_pad: 4, floor_gap: 4 };
    Object.entries(counts).forEach(([type, count]) => {
      for (let i = 0; i < count; i++) {
        const obs = this._createObstacle(type);
        obs.mesh.visible = false;
        this.group.add(obs.mesh);
        this.pools[type].push(obs);
      }
    });

    // Collectible Golden Data Shards pool
    const shardGeo = new THREE.OctahedronGeometry(0.32, 0);
    const shardMat = new THREE.MeshBasicMaterial({ color: COLORS.amber });
    const ringGeo = new THREE.RingGeometry(0.42, 0.48, 16);
    const ringMat = new THREE.MeshBasicMaterial({
      color: COLORS.gold,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(shardGeo, shardMat);
      core.scale.set(0.75, 1.35, 0.75);
      g.add(core);
      const r = new THREE.Mesh(ringGeo, ringMat);
      g.add(r);
      g.visible = false;
      this.group.add(g);
      this.shardPool.push({ mesh: g, core, x: 0, y: 1.0, z: -100, collected: false });
    }
  }

  _createObstacle(type) {
    const root = new THREE.Group();
    const obs = {
      type,
      mesh: root,
      z: -100,
      width: 2.4,
      height: 1.0,
      depth: 1.1,
      x: 0,
      phase: 0,
      freq: 2.0,
      amp: 2.5,
      minClearance: Infinity,
      nearMissAwarded: false,
      parts: {},
      hazards: [],
    };

    if (type === 'low_barrier') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1, 0.92, 0.95), this.matMonolith);
      body.position.y = 0.46;
      body.castShadow = true;
      root.add(body);

      const topStrip = new THREE.Mesh(new THREE.BoxGeometry(1.01, 0.08, 1.0), this.matCrimsonTrim);
      topStrip.position.y = 0.94;
      root.add(topStrip);

      const chevron = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.04, 1.02), this.matAmberWarn);
      chevron.position.y = 0.68;
      root.add(chevron);

      obs.parts = { body, topStrip, chevron };
      obs.height = 1.0;
      obs.depth = 0.95;
    } else if (type === 'high_wall') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1, 5.4, 1.35), this.matMonolith);
      body.position.y = 2.7;
      body.castShadow = true;
      root.add(body);

      const edgeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5.4, 1.4), this.matCrimsonTrim);
      edgeL.position.set(-0.5, 2.7, 0);
      root.add(edgeL);

      const edgeR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5.4, 1.4), this.matCrimsonTrim);
      edgeR.position.set(0.5, 2.7, 0);
      root.add(edgeR);

      obs.parts = { body, edgeL, edgeR };
      obs.height = 5.4;
      obs.depth = 1.35;
    } else if (type === 'laser_h') {
      const beamGroup = new THREE.Group();
      // Triple-layer volumetric crimson energy beam
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 5.9, 8), this.matLaserCore);
      core.position.y = 2.95;
      beamGroup.add(core);

      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 5.9, 10), this.matLaserGlow);
      glow.position.y = 2.95;
      beamGroup.add(glow);

      const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 5.9, 10), this.matLaserHalo);
      halo.position.y = 2.95;
      beamGroup.add(halo);

      // Floor reflection pool under the laser emitter
      const floorPool = new THREE.Mesh(new THREE.CircleGeometry(0.95, 16), this.matFloorGlow);
      floorPool.rotation.x = -Math.PI / 2;
      floorPool.position.y = 0.04;
      beamGroup.add(floorPool);

      const emitterBase = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.26, 0.7), this.matDoor);
      emitterBase.position.y = 0.13;
      beamGroup.add(emitterBase);
      root.add(beamGroup);

      const beamGroup2 = beamGroup.clone();
      beamGroup2.visible = false;
      root.add(beamGroup2);

      const trackRail = new THREE.Mesh(new THREE.BoxGeometry(TRACK.width - 0.6, 0.08, 0.28), this.matDoor);
      trackRail.position.y = 0.04;
      root.add(trackRail);

      obs.parts = { beam1: beamGroup, beam2: beamGroup2 };
      obs.dual = false;
      obs.depth = 0.52;
    } else if (type === 'laser_v') {
      const pylonGeo = new THREE.BoxGeometry(0.62, 5.4, 0.85);
      const pylonL = new THREE.Mesh(pylonGeo, this.matDoor);
      pylonL.position.set(-TRACK.halfWidth + 0.1, 2.7, 0);
      root.add(pylonL);

      const pylonR = new THREE.Mesh(pylonGeo, this.matDoor);
      pylonR.position.set(TRACK.halfWidth - 0.1, 2.7, 0);
      root.add(pylonR);

      // Floor crimson reflection line spanning the corridor
      const floorStrip = new THREE.Mesh(new THREE.PlaneGeometry(TRACK.width - 0.6, 0.9), this.matFloorGlow);
      floorStrip.rotation.x = -Math.PI / 2;
      floorStrip.position.y = 0.04;
      root.add(floorStrip);

      const barGroup = new THREE.Group();
      const span = TRACK.width - 0.6;
      barGroup.add(new THREE.Mesh(new THREE.BoxGeometry(span, 0.09, 0.09), this.matLaserCore));
      barGroup.add(new THREE.Mesh(new THREE.BoxGeometry(span, 0.28, 0.28), this.matLaserGlow));
      barGroup.add(new THREE.Mesh(new THREE.BoxGeometry(span, 0.58, 0.58), this.matLaserHalo));
      root.add(barGroup);

      obs.parts = { bar: barGroup };
      obs.depth = 0.45;
    } else if (type === 'closing_doors') {
      const doorWidth = TRACK.halfWidth + 0.4;
      const doorGeo = new THREE.BoxGeometry(doorWidth, 5.8, 1.45);
      const seamGeo = new THREE.BoxGeometry(0.12, 5.8, 1.52);

      const leftGroup = new THREE.Group();
      const leftDoor = new THREE.Mesh(doorGeo, this.matDoor);
      leftDoor.position.set(-doorWidth / 2, 2.9, 0);
      leftDoor.castShadow = true;
      leftGroup.add(leftDoor);
      const leftSeam = new THREE.Mesh(seamGeo, this.matCrimsonTrim);
      leftSeam.position.set(0, 2.9, 0);
      leftGroup.add(leftSeam);
      root.add(leftGroup);

      const rightGroup = new THREE.Group();
      const rightDoor = new THREE.Mesh(doorGeo, this.matDoor);
      rightDoor.position.set(doorWidth / 2, 2.9, 0);
      rightDoor.castShadow = true;
      rightGroup.add(rightDoor);
      const rightSeam = new THREE.Mesh(seamGeo, this.matCrimsonTrim);
      rightSeam.position.set(0, 2.9, 0);
      rightGroup.add(rightSeam);
      root.add(rightGroup);

      obs.parts = { leftDoor: leftGroup, rightDoor: rightGroup };
      obs.doorWidth = doorWidth;
      obs.depth = 1.45;
    } else if (type === 'falling_block') {
      // Falling Brutalist Monolith Block with Ground Impact Reticle
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.6, 1.8), this.matMonolith);
      body.castShadow = true;
      root.add(body);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.14, 1.84), this.matCrimsonTrim);
      trim.position.y = -1.72;
      body.add(trim);

      const reticle = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.32, 24),
        new THREE.MeshBasicMaterial({
          color: COLORS.crimson,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      reticle.rotation.x = -Math.PI / 2;
      reticle.position.y = 0.05;
      root.add(reticle);

      obs.parts = { body, reticle };
      obs.width = 2.3;
      obs.height = 3.6;
      obs.depth = 1.8;
    } else if (type === 'crystal_wall') {
      // Breakable translucent golden-ice glass wall (Smash Hit feel)
      const paneMat = new THREE.MeshStandardMaterial({
        color: 0xd8eeff,
        emissive: 0x3b607a,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.34,
        roughness: 0.08,
        metalness: 0.25,
      });
      const pane = new THREE.Mesh(new THREE.BoxGeometry(TRACK.width - 0.5, 4.6, 0.25), paneMat);
      pane.position.y = 2.3;
      root.add(pane);

      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(TRACK.width - 0.45, 0.12, 0.3),
        this.matAmberWarn
      );
      frame.position.y = 4.6;
      root.add(frame);

      obs.parts = { pane };
      obs.width = TRACK.width - 0.5;
      obs.height = 4.6;
      obs.depth = 0.35;
    } else if (type === 'invert_gate') {
      // 180-degree Gravity/Camera Inversion Portal Gate
      const portalMat = new THREE.MeshBasicMaterial({
        color: COLORS.amber,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const field = new THREE.Mesh(new THREE.PlaneGeometry(TRACK.width - 0.4, 5.2), portalMat);
      field.position.y = 2.6;
      root.add(field);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(TRACK.width, 0.16, 0.22), this.matAmberWarn);
      topBar.position.y = 5.2;
      root.add(topBar);

      obs.parts = { field };
      obs.width = TRACK.width;
      obs.height = 5.2;
      obs.depth = 0.4;
    } else if (type === 'boost_ring') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.07, 10, 28),
        this.matAmberWarn
      );
      ring.position.y = 1.35;
      root.add(ring);
      obs.parts = { ring };
      obs.width = 2.3;
      obs.height = 2.3;
      obs.depth = 0.4;
    } else if (type === 'jump_pad') {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.14, 1.8),
        this.matAmberWarn
      );
      pad.position.y = 0.07;
      root.add(pad);
      obs.parts = { pad };
      obs.width = 2.5;
      obs.height = 0.25;
      obs.depth = 1.8;
    } else if (type === 'floor_gap') {
      const pit = new THREE.Mesh(
        new THREE.BoxGeometry(1, 0.08, 2.7),
        new THREE.MeshBasicMaterial({ color: 0x020204 })
      );
      pit.position.y = 0.04;
      root.add(pit);
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(1.04, 0.05, 2.76),
        this.matCrimsonTrim
      );
      rim.position.y = 0.02;
      root.add(rim);
      obs.parts = { pit, rim };
      obs.width = 3.0;
      obs.height = 0.15;
      obs.depth = 2.7;
    }

    return obs;
  }

  _acquire(type) {
    const pool = this.pools[type];
    if (pool.length > 0) return pool.pop();
    const obs = this._createObstacle(type);
    this.group.add(obs.mesh);
    return obs;
  }

  _release(obs) {
    obs.mesh.visible = false;
    this.pools[obs.type].push(obs);
  }

  reset() {
    while (this.active.length > 0) this._release(this.active.pop());
    while (this.shards.length > 0) {
      const s = this.shards.pop();
      s.mesh.visible = false;
      this.shardPool.push(s);
    }
    this.nextSpawnZ = -46;
    this.spawnCount = 0;
    this.recentPatterns = [];
  }

  _spawnShard(x, y, z) {
    if (this.shardPool.length === 0) return;
    const s = this.shardPool.pop();
    s.x = x;
    s.y = y;
    s.z = z;
    s.collected = false;
    s.mesh.visible = true;
    s.mesh.position.set(x, y, z);
    this.shards.push(s);
  }

  pushBack(dz) {
    this.nextSpawnZ -= dz;
    for (let i = 0; i < this.active.length; i++) {
      this.active[i].z -= dz;
      this.active[i].mesh.position.z = this.active[i].z;
      this.active[i].mesh.scale.set(1, 1, 1);
      this.active[i].mesh.position.y = 0;
    }
  }

  _placePiece(type, z, difficulty, cfg = {}) {
    const obs = this._acquire(type);
    obs.z = z;
    obs.minClearance = Infinity;
    obs.nearMissAwarded = false;
    obs.phasedAwarded = false;
    obs.shattered = false;
    obs.triggered = false;
    obs.phase = cfg.phase !== undefined ? cfg.phase : this.rng() * Math.PI * 2;
    obs.mesh.visible = true;
    obs.mesh.scale.set(1, 1, 1);
    obs.mesh.position.set(0, 0, z);

    if (type === 'low_barrier') {
      const fullWidth = cfg.fullWidth !== undefined ? cfg.fullWidth : this.rng() < 0.6 + difficulty * 0.2;
      const w = fullWidth ? TRACK.width - 0.5 : 5.2;
      obs.width = w;
      obs.x = cfg.x !== undefined ? cfg.x : fullWidth ? 0 : this.rng() < 0.5 ? -1.8 : 1.8;
      obs.parts.body.scale.x = w;
      obs.parts.topStrip.scale.x = w;
      obs.parts.chevron.scale.x = w;
      obs.mesh.position.x = obs.x;
      if (this.rng() < 0.55) this._spawnShard(obs.x, 2.35, z);
    } else if (type === 'high_wall') {
      const wide = cfg.wide !== undefined ? cfg.wide : this.rng() < 0.35 + difficulty * 0.25;
      const w = cfg.w || (wide ? 4.8 : 2.75);
      obs.width = w;
      obs.x = cfg.x !== undefined ? cfg.x : wide ? (this.rng() < 0.5 ? -2.0 : 2.0) : TRACK.lanePositions[Math.floor(this.rng() * 3)];
      obs.parts.body.scale.x = w;
      obs.parts.edgeL.position.x = -w * 0.5;
      obs.parts.edgeR.position.x = w * 0.5;
      obs.mesh.position.x = obs.x;
      if (this.rng() < 0.48) {
        const edgeX = obs.x >= 0 ? obs.x - w * 0.5 - 0.95 : obs.x + w * 0.5 + 0.95;
        this._spawnShard(Math.max(-3.3, Math.min(3.3, edgeX)), 0.95, z);
      }
    } else if (type === 'laser_h') {
      obs.freq = cfg.freq || (2.4 + difficulty * 2.2);
      obs.amp = TRACK.playableHalfWidth - 0.2;
      obs.dual = cfg.dual !== undefined ? cfg.dual : (difficulty > 0.32 && this.rng() < 0.45);
      obs.parts.beam2.visible = obs.dual;
    } else if (type === 'laser_v') {
      obs.freq = cfg.freq || (2.5 + difficulty * 2.0);
      obs.amp = 1.65;
    } else if (type === 'closing_doors') {
      obs.freq = cfg.freq || (1.9 + difficulty * 1.5);
      obs.minGapHalf = 0.88 - difficulty * 0.1;
      obs.maxGapHalf = 2.95 - difficulty * 0.25;
      if (this.rng() < 0.5) this._spawnShard(0, 0.95, z);
    } else if (type === 'falling_block') {
      obs.x = cfg.x !== undefined ? cfg.x : TRACK.lanePositions[Math.floor(this.rng() * 3)];
      obs.mesh.position.x = obs.x;
      obs.parts.body.position.y = 14;
      obs.dropStartZ = -58;
    } else if (type === 'boost_ring' || type === 'jump_pad') {
      obs.x = cfg.x !== undefined ? cfg.x : TRACK.lanePositions[Math.floor(this.rng() * 3)];
      obs.mesh.position.x = obs.x;
    } else if (type === 'floor_gap') {
      obs.x = cfg.x !== undefined ? cfg.x : TRACK.lanePositions[Math.floor(this.rng() * 3)];
      obs.width = cfg.w || 3.0;
      obs.parts.pit.scale.x = obs.width;
      obs.parts.rim.scale.x = obs.width;
      obs.mesh.position.x = obs.x;
    }

    this._updateObstacleKinematics(obs, 0);
    this.active.push(obs);
    return obs;
  }

  _spawnNext(difficulty, currentSpeed) {
    this.spawnCount++;
    const z = this.nextSpawnZ;
    const baseGap = Math.max(20, 27 + (currentSpeed - GAME.baseSpeed) * 0.55 - difficulty * 6);

    if (this.spawnCount >= 10 && this.spawnCount % 11 === 0) {
      this._placePiece('invert_gate', z, difficulty);
      this.nextSpawnZ = z - baseGap * 1.15;
      return;
    }

    if (this.spawnCount >= 4 && this.spawnCount % 3 === 0) {
      let pattern = Math.floor(this.rng() * 22);
      let tries = 0;
      while (this.recentPatterns.includes(pattern) && tries++ < 8) {
        pattern = Math.floor(this.rng() * 22);
      }
      this.recentPatterns.push(pattern);
      if (this.recentPatterns.length > 3) this.recentPatterns.shift();
      const side = this.rng() < 0.5 ? -1 : 1;
      const step = Math.max(15.5, baseGap * 0.72);
      const f = 2.4 + difficulty * 1.6;

      if (pattern === 20) {
        this._placePiece('boost_ring', z, difficulty, { x: side * 1.8 });
        this._placePiece('crystal_wall', z - step * 0.9, difficulty);
        this._placePiece('high_wall', z - step * 1.85, difficulty, { wide: true, x: -side * 2.0 });
        this.nextSpawnZ = z - step * 1.85 - baseGap * 1.1;
        return;
      }
      if (pattern === 21) {
        this._placePiece('jump_pad', z, difficulty, { x: 0 });
        this._placePiece('floor_gap', z - step * 0.65, difficulty, { x: 0, w: 4.4 });
        this._placePiece('boost_ring', z - step * 1.4, difficulty, { x: side * 1.6 });
        this.nextSpawnZ = z - step * 1.4 - baseGap * 1.1;
        return;
      }

      if (pattern === 0) {
        this._placePiece('laser_h', z, difficulty, { phase: 0, freq: f, dual: false });
        this._placePiece('crystal_wall', z - step, difficulty);
        this._placePiece('laser_h', z - step * 2, difficulty, { phase: 2.8, freq: f, dual: difficulty > 0.4 });
        this.nextSpawnZ = z - step * 2 - baseGap * 1.1;
        return;
      }
      if (pattern === 1) {
        this._placePiece('low_barrier', z, difficulty, { fullWidth: true });
        this._placePiece('closing_doors', z - step, difficulty, { freq: 2.2 + difficulty * 1.4 });
        this.nextSpawnZ = z - step - baseGap * 1.1;
        return;
      }
      if (pattern === 2) {
        this._placePiece('high_wall', z, difficulty, { wide: true, x: side * 2.0 });
        this._placePiece('high_wall', z - step, difficulty, { wide: true, x: -side * 2.0 });
        this._placePiece('high_wall', z - step * 2, difficulty, { wide: true, x: side * 2.0 });
        this.nextSpawnZ = z - step * 2 - baseGap * 1.1;
        return;
      }
      if (pattern === 3) {
        this._placePiece('falling_block', z, difficulty, { x: side * 2.6 });
        this._placePiece('falling_block', z - step * 0.65, difficulty, { x: -side * 2.6 });
        this._placePiece('laser_v', z - step * 1.45, difficulty, { freq: 2.3 + difficulty * 1.4 });
        this.nextSpawnZ = z - step * 1.45 - baseGap * 1.1;
        return;
      }
      if (pattern === 4) {
        this._placePiece('low_barrier', z, difficulty, { fullWidth: true });
        this._placePiece('crystal_wall', z - step * 0.9, difficulty);
        this._placePiece('high_wall', z - step * 1.85, difficulty, { wide: true, x: side * 2.0 });
        this.nextSpawnZ = z - step * 1.85 - baseGap * 1.1;
        return;
      }
      if (pattern === 5) {
        this._placePiece('closing_doors', z, difficulty, { phase: 0 });
        this._placePiece('closing_doors', z - step * 1.1, difficulty, { phase: Math.PI });
        this.nextSpawnZ = z - step * 1.1 - baseGap * 1.15;
        return;
      }
      if (pattern === 6) {
        this._placePiece('high_wall', z, difficulty, { wide: true, x: side * 2.0 });
        this._placePiece('laser_v', z - step, difficulty);
        this._placePiece('high_wall', z - step * 2, difficulty, { wide: true, x: -side * 2.0 });
        this.nextSpawnZ = z - step * 2 - baseGap * 1.1;
        return;
      }
      if (pattern === 7) {
        this._placePiece('falling_block', z, difficulty, { x: side * 2.6 });
        this._placePiece('falling_block', z - step * 0.75, difficulty, { x: 0 });
        this._placePiece('falling_block', z - step * 1.5, difficulty, { x: -side * 2.6 });
        this.nextSpawnZ = z - step * 1.5 - baseGap * 1.1;
        return;
      }
      if (pattern === 8) {
        this._placePiece('laser_v', z, difficulty, { phase: 0 });
        this._placePiece('laser_h', z - step, difficulty, { phase: 1.4, dual: false });
        this._placePiece('crystal_wall', z - step * 1.9, difficulty);
        this.nextSpawnZ = z - step * 1.9 - baseGap * 1.1;
        return;
      }
      if (pattern === 9) {
        this._placePiece('high_wall', z, difficulty, { wide: false, x: 0, w: 2.8 });
        this._placePiece('low_barrier', z - step, difficulty, { fullWidth: false, x: side * 1.8 });
        this._placePiece('low_barrier', z - step * 1.85, difficulty, { fullWidth: false, x: -side * 1.8 });
        this.nextSpawnZ = z - step * 1.85 - baseGap * 1.1;
        return;
      }
      if (pattern === 10) {
        this._placePiece('low_barrier', z, difficulty, { fullWidth: false, x: side * 1.8 });
        this._placePiece('high_wall', z - step, difficulty, { wide: true, x: -side * 2.0 });
        this._placePiece('laser_h', z - step * 1.95, difficulty, { dual: false });
        this.nextSpawnZ = z - step * 1.95 - baseGap * 1.1;
        return;
      }
      if (pattern === 11) {
        this._placePiece('closing_doors', z, difficulty);
        this._placePiece('laser_h', z - step * 1.05, difficulty, { dual: false });
        this._placePiece('crystal_wall', z - step * 1.95, difficulty);
        this.nextSpawnZ = z - step * 1.95 - baseGap * 1.1;
        return;
      }
      if (pattern === 12) {
        this._placePiece('high_wall', z, difficulty, { wide: false, x: -3.0, w: 2.6 });
        this._placePiece('high_wall', z, difficulty, { wide: false, x: 3.0, w: 2.6 });
        this._placePiece('low_barrier', z - step, difficulty, { fullWidth: true });
        this._placePiece('crystal_wall', z - step * 1.9, difficulty);
        this.nextSpawnZ = z - step * 1.9 - baseGap * 1.1;
        return;
      }
      if (pattern === 13) {
        this._placePiece('laser_v', z, difficulty, { phase: 0 });
        this._placePiece('laser_v', z - step, difficulty, { phase: Math.PI });
        this._placePiece('laser_h', z - step * 2, difficulty, { dual: false });
        this.nextSpawnZ = z - step * 2 - baseGap * 1.1;
        return;
      }
      if (pattern === 14) {
        this._placePiece('high_wall', z, difficulty, { wide: false, x: 0, w: 2.6 });
        this._placePiece('high_wall', z - step, difficulty, { wide: false, x: side * 2.5, w: 2.6 });
        this._placePiece('high_wall', z - step * 2, difficulty, { wide: false, x: -side * 2.5, w: 2.6 });
        this.nextSpawnZ = z - step * 2 - baseGap * 1.1;
        return;
      }
      if (pattern === 15) {
        this._placePiece('closing_doors', z, difficulty);
        this._placePiece('falling_block', z - step, difficulty, { x: 0 });
        this._placePiece('low_barrier', z - step * 1.9, difficulty, { fullWidth: false, x: side * 1.8 });
        this.nextSpawnZ = z - step * 1.9 - baseGap * 1.1;
        return;
      }
      if (pattern === 16) {
        this._placePiece('low_barrier', z, difficulty, { fullWidth: true });
        this._placePiece('laser_v', z - step, difficulty, { phase: 0 });
        this._placePiece('low_barrier', z - step * 2, difficulty, { fullWidth: true });
        this.nextSpawnZ = z - step * 2 - baseGap * 1.1;
        return;
      }
      if (pattern === 17) {
        this._placePiece('falling_block', z, difficulty, { x: side * 2.6 });
        this._placePiece('laser_h', z - step, difficulty, { dual: false });
        this._placePiece('falling_block', z - step * 1.9, difficulty, { x: -side * 2.6 });
        this._placePiece('crystal_wall', z - step * 2.65, difficulty);
        this.nextSpawnZ = z - step * 2.65 - baseGap * 1.1;
        return;
      }
      if (pattern === 18) {
        this._placePiece('high_wall', z, difficulty, { wide: true, x: side * 2.0 });
        this._placePiece('closing_doors', z - step, difficulty);
        this._placePiece('high_wall', z - step * 2.05, difficulty, { wide: true, x: -side * 2.0 });
        this.nextSpawnZ = z - step * 2.05 - baseGap * 1.1;
        return;
      }
      this._placePiece('crystal_wall', z, difficulty);
      this._placePiece('laser_h', z - step * 0.95, difficulty, { phase: 0, dual: false });
      this._placePiece('laser_v', z - step * 1.9, difficulty, { phase: 1.6 });
      this._placePiece('crystal_wall', z - step * 2.75, difficulty);
      this.nextSpawnZ = z - step * 2.75 - baseGap * 1.1;
      return;
    }

    let type = 'high_wall';
    const roll = this.rng();
    if (this.spawnCount === 1) type = 'high_wall';
    else if (this.spawnCount === 2) type = 'low_barrier';
    else if (this.spawnCount === 3) type = 'crystal_wall';
    else if (roll < 0.16 - difficulty * 0.02) type = 'high_wall';
    else if (roll < 0.28 - difficulty * 0.02) type = 'low_barrier';
    else if (roll < 0.42) type = 'laser_h';
    else if (roll < 0.53) type = 'laser_v';
    else if (roll < 0.64) type = 'closing_doors';
    else if (roll < 0.74) type = 'falling_block';
    else if (roll < 0.83) type = 'crystal_wall';
    else if (roll < 0.90) type = 'floor_gap';
    else if (roll < 0.95) type = 'boost_ring';
    else type = 'jump_pad';

    this._placePiece(type, z, difficulty);
    this.nextSpawnZ = z - (baseGap + this.rng() * 4.5);
  }

  _updateObstacleKinematics(obs, gameTime) {
    obs.hazards.length = 0;
    const zMin = obs.z - obs.depth * 0.5;
    const zMax = obs.z + obs.depth * 0.5;

    if (obs.type === 'low_barrier' || obs.type === 'high_wall') {
      obs.hazards.push({
        minX: obs.x - obs.width * 0.5,
        maxX: obs.x + obs.width * 0.5,
        minY: 0,
        maxY: obs.height,
        minZ: zMin,
        maxZ: zMax,
      });
    } else if (obs.type === 'laser_h') {
      const bx1 = Math.sin(gameTime * obs.freq + obs.phase) * obs.amp;
      obs.parts.beam1.position.x = bx1;
      obs.hazards.push({ minX: bx1 - 0.24, maxX: bx1 + 0.24, minY: 0, maxY: 5.8, minZ: zMin, maxZ: zMax });
      if (obs.dual) {
        const bx2 = Math.sin(gameTime * obs.freq + obs.phase + Math.PI) * obs.amp;
        obs.parts.beam2.position.x = bx2;
        obs.hazards.push({ minX: bx2 - 0.24, maxX: bx2 + 0.24, minY: 0, maxY: 5.8, minZ: zMin, maxZ: zMax });
      }
    } else if (obs.type === 'laser_v') {
      const s = (Math.sin(gameTime * obs.freq + obs.phase) + 1) * 0.5;
      const smooth = s * s * (3 - 2 * s);
      const by = 0.62 + smooth * 2.65;
      obs.parts.bar.position.y = by;
      obs.hazards.push({
        minX: -TRACK.halfWidth + 0.3,
        maxX: TRACK.halfWidth - 0.3,
        minY: by - 0.17,
        maxY: by + 0.17,
        minZ: zMin,
        maxZ: zMax,
      });
    } else if (obs.type === 'closing_doors') {
      const raw = (Math.sin(gameTime * obs.freq + obs.phase) + 1) * 0.5;
      const gapHalf = obs.minGapHalf + raw * (obs.maxGapHalf - obs.minGapHalf);
      obs.parts.leftDoor.position.x = -gapHalf;
      obs.parts.rightDoor.position.x = gapHalf;
      obs.hazards.push(
        { minX: -TRACK.halfWidth - 1.5, maxX: -gapHalf, minY: 0, maxY: 5.8, minZ: zMin, maxZ: zMax },
        { minX: gapHalf, maxX: TRACK.halfWidth + 1.5, minY: 0, maxY: 5.8, minZ: zMin, maxZ: zMax }
      );
    } else if (obs.type === 'falling_block') {
      // Plummets smoothly from y=14 to y=1.8 as obs.z approaches from -58 to -16
      const dropProgress = Math.max(0, Math.min(1, (obs.z - (-58)) / 42));
      const eased = dropProgress * dropProgress * dropProgress;
      const centerY = 14 - eased * 12.2;
      obs.parts.body.position.y = centerY;
      obs.parts.reticle.scale.setScalar(1.3 - eased * 0.35);
      obs.parts.reticle.material.opacity = dropProgress < 0.98 ? 0.35 + eased * 0.55 : 0.15;
      obs.hazards.push({
        minX: obs.x - obs.width * 0.5,
        maxX: obs.x + obs.width * 0.5,
        minY: centerY - obs.height * 0.5,
        maxY: centerY + obs.height * 0.5,
        minZ: zMin,
        maxZ: zMax,
      });
    }
  }

  update(speed, gameDt, gameTime, difficulty, player, magnetRadius = 1.05, nearMissMargin = GAME.nearMissMargin) {
    if (this.matLaserGlow.uniforms) {
      this.matLaserGlow.uniforms.uTime.value = gameTime;
    }
    const dz = speed * gameDt;
    this.nextSpawnZ += dz;

    while (this.nextSpawnZ > -145) {
      this._spawnNext(difficulty, speed);
    }

    const pxMin = player.x - PLAYER.hurtHalfX;
    const pxMax = player.x + PLAYER.hurtHalfX;
    const pyMin = player.y - PLAYER.hurtHalfY;
    const pyMax = player.y + PLAYER.hurtHalfY;
    const pzMin = -PLAYER.hurtHalfZ;
    const pzMax = PLAYER.hurtHalfZ;

    let collided = false;
    let phasedThrough = false;
    let shatteredCrystal = false;
    let invertedGate = false;
    let hitBoostRing = false;
    let hitJumpPad = false;
    const nearMisses = [];
    const collectedShards = [];
    let nearestLaserDist = 99;

    // Update Collectible Data Shards (+ Magnetic Pull upgrade)
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.z += dz;
      if (!s.collected && player.alive && s.z > -12 && s.z < 1.2 && magnetRadius > 1.2) {
        const dxy = Math.hypot(player.x - s.x, player.y - s.y);
        if (dxy < magnetRadius + 1.5) {
          s.x += (player.x - s.x) * Math.min(1, gameDt * 10 + 0.08);
          s.y += (player.y - s.y) * Math.min(1, gameDt * 10 + 0.08);
          s.mesh.position.x = s.x;
          s.mesh.position.y = s.y;
        }
      }
      s.mesh.position.z = s.z;
      s.core.rotation.y += gameDt * 3.2;
      if (!s.collected && player.alive && Math.abs(s.z) < 1.2) {
        if (Math.hypot(player.x - s.x, player.y - s.y) < magnetRadius) {
          s.collected = true;
          collectedShards.push({ x: s.x, y: s.y, z: s.z });
          s.mesh.visible = false;
        }
      }
      if (s.z > 1.5 || s.collected) {
        s.mesh.visible = false;
        this.shards.splice(i, 1);
        this.shardPool.push(s);
      }
    }

    for (let i = this.active.length - 1; i >= 0; i--) {
      const obs = this.active[i];
      obs.z += dz;
      obs.mesh.position.z = obs.z;
      this._updateObstacleKinematics(obs, gameTime);

      if (obs.type === 'invert_gate') {
        if (!obs.triggered && Math.abs(obs.z) < 0.9 && player.alive) {
          obs.triggered = true;
          invertedGate = true;
        }
        if (obs.z > 3.2) { this.active.splice(i, 1); this._release(obs); }
        continue;
      }

      if (obs.type === 'boost_ring') {
        if (!obs.triggered && Math.abs(obs.z) < 0.95 && Math.abs(player.x - obs.x) < 1.45 && player.alive) {
          obs.triggered = true;
          hitBoostRing = true;
          this.active.splice(i, 1);
          this._release(obs);
          continue;
        }
        if (obs.z > 1.85) { this.active.splice(i, 1); this._release(obs); }
        continue;
      }

      if (obs.type === 'jump_pad') {
        if (!obs.triggered && Math.abs(obs.z) < 1.1 && Math.abs(player.x - obs.x) < obs.width * 0.55 && player.y < 1.45 && player.alive) {
          obs.triggered = true;
          hitJumpPad = true;
        }
        if (obs.z > 1.85) { this.active.splice(i, 1); this._release(obs); }
        continue;
      }

      if (obs.type === 'floor_gap') {
        if (player.alive && Math.abs(obs.z) < 1.35) {
          const overGap = Math.abs(player.x - obs.x) < obs.width * 0.46;
          if (overGap && player.y < 1.05) {
            if (player.dashTimer > 0) {
              if (!obs.phasedAwarded) { obs.phasedAwarded = true; phasedThrough = true; }
            } else if (player.invulnTimer <= 0) {
              collided = true;
            }
          } else if (overGap && player.y >= 1.05) {
            obs.minClearance = Math.min(obs.minClearance, player.y - 0.85);
          }
        }
        if (!collided && !obs.nearMissAwarded && obs.z > 1.0) {
          obs.nearMissAwarded = true;
          if (obs.minClearance > 0 && obs.minClearance <= nearMissMargin) nearMisses.push({ x: player.x, y: player.y, z: 0.1 });
        }
        if (obs.z > 1.85) { this.active.splice(i, 1); this._release(obs); }
        continue;
      }

      if (obs.type === 'crystal_wall') {
        if (!obs.shattered && Math.abs(obs.z) < 0.85 && player.alive) {
          obs.shattered = true;
          shatteredCrystal = true;
          this.active.splice(i, 1);
          this._release(obs);
          continue;
        }
        if (obs.z > 3.2) { this.active.splice(i, 1); this._release(obs); }
        continue;
      }

      if ((obs.type === 'laser_h' || obs.type === 'laser_v') && obs.z < 4) {
        const d = Math.abs(obs.z);
        if (d < nearestLaserDist) nearestLaserDist = d;
      }

      if (player.alive && obs.z > -2.5 && obs.z < 2.6) {
        for (let h = 0; h < obs.hazards.length; h++) {
          const box = obs.hazards[h];
          const zOverlap = pzMax >= box.minZ && pzMin <= box.maxZ;
          if (zOverlap) {
            const xOverlap = pxMax >= box.minX && pxMin <= box.maxX;
            const yOverlap = pyMax >= box.minY && pyMin <= box.maxY;
            if (xOverlap && yOverlap) {
              if (player.dashTimer > 0) {
                if (!obs.phasedAwarded) {
                  obs.phasedAwarded = true;
                  phasedThrough = true;
                }
              } else if (player.invulnTimer <= 0) {
                collided = true;
              }
            } else {
              const distXY = boxDistanceXY(pxMin, pxMax, pyMin, pyMax, box.minX, box.maxX, box.minY, box.maxY);
              if (distXY < obs.minClearance) obs.minClearance = distXY;
            }
          }
        }

        if (!collided && !obs.nearMissAwarded && obs.z > PLAYER.hurtHalfZ + obs.depth * 0.5) {
          obs.nearMissAwarded = true;
          if (obs.minClearance > 0 && obs.minClearance <= nearMissMargin) {
            nearMisses.push({ x: player.x, y: player.y, z: 0.1 });
          }
        }
      }

      // Immediately dissolve & despawn passed obstacles behind player for optimal performance
      if (obs.z > 1.0) {
        const t = Math.min(1, (obs.z - 1.0) / 0.85);
        obs.mesh.scale.y = Math.max(0.001, 1 - t);
        obs.mesh.position.y = -t * 0.4;
      }

      if (obs.z > 1.85) {
        obs.mesh.scale.set(1, 1, 1);
        obs.mesh.position.y = 0;
        this.active.splice(i, 1);
        this._release(obs);
      }
    }

    return { collided, phasedThrough, shatteredCrystal, invertedGate, hitBoostRing, hitJumpPad, nearMisses, collectedShards, nearestLaserDist };
  }
}
