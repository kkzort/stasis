import * as THREE from 'three';
import { COLORS, SECTORS, TRACK } from './config.js';

/**
 * Generates a studio-grade procedural PBR environment map (warm zenith light strips,
 * cool architectural slate bounce, deep obsidian nadir) for crisp metallic reflections.
 */
export function createMonolithEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0, '#1c2433');
  skyGrad.addColorStop(0.45, '#0b0c11');
  skyGrad.addColorStop(0.55, '#060608');
  skyGrad.addColorStop(1, '#030305');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft studio overhead softbox strips
  const goldStrip = ctx.createLinearGradient(0, 14, 0, 74);
  goldStrip.addColorStop(0, 'rgba(245, 200, 110, 0)');
  goldStrip.addColorStop(0.5, 'rgba(245, 200, 110, 0.92)');
  goldStrip.addColorStop(1, 'rgba(245, 200, 110, 0)');
  ctx.fillStyle = goldStrip;
  ctx.fillRect(0, 14, w, 60);

  // Crisp cool-steel architectural side key strips
  ctx.fillStyle = 'rgba(150, 195, 230, 0.52)';
  ctx.fillRect(w * 0.16, h * 0.22, 34, h * 0.48);
  ctx.fillRect(w * 0.78, h * 0.22, 34, h * 0.48);

  // Warm horizon aperture bloom
  const hor = ctx.createRadialGradient(w * 0.5, h * 0.48, 4, w * 0.5, h * 0.48, 105);
  hor.addColorStop(0, 'rgba(255, 214, 130, 1)');
  hor.addColorStop(0.38, 'rgba(229, 184, 75, 0.34)');
  hor.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = hor;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;

  const envRT = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return envRT.texture;
}

function createShaftTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(245, 205, 115, 0.22)');
  g.addColorStop(0.6, 'rgba(229, 184, 75, 0.06)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);

  ctx.globalCompositeOperation = 'destination-in';
  const h = ctx.createLinearGradient(0, 0, 128, 0);
  h.addColorStop(0, 'rgba(0,0,0,0)');
  h.addColorStop(0.5, 'rgba(0,0,0,1)');
  h.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = h;
  ctx.fillRect(0, 0, 128, 256);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Custom GLSL Wet-Obsidian Reflection & Architectural Grid Overlay Shader
 * laid directly over the shadow-receiving brutalist bridge deck.
 */
function createWetFloorShaderMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uScroll: { value: 0 },
      uTime: { value: 0 },
      uPlayerPos: { value: new THREE.Vector3(0, 0.72, 0) },
      uAccent: { value: new THREE.Color(COLORS.gold) },
      uBeat: { value: 0 },
      uStasis: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uScroll;
      uniform float uTime;
      uniform vec3 uPlayerPos;
      uniform vec3 uAccent;
      uniform float uBeat;
      uniform float uStasis;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float x = vWorldPos.x;
        float z = vWorldPos.z;
        float zScrolled = z - uScroll;

        // Distance exponential fog fade
        float distFade = exp(-0.0155 * max(0.0, -z + 6.0));

        // Wet brushed-slate micro-reflection shimmer
        float wetNoise = noise(vec2(x * 1.4, zScrolled * 0.22));
        float wetSheen = smoothstep(0.45, 0.85, wetNoise) * 0.055;

        // Crisp architectural expansion joints & subtle 3-lane hairlines
        float slabZ = abs(fract(zScrolled / 12.0) - 0.5);
        float seamLine = smoothstep(0.485, 0.498, slabZ) * (0.22 + uBeat * 0.14);

        float lane1 = exp(-abs(abs(x) - 1.55) * 42.0) * 0.24;
        float edgeRail = exp(-abs(abs(x) - 4.72) * 28.0) * (0.75 + uBeat * 0.3);

        // Subtle horizon specular reflection down the wet center lane
        float centerGlint = exp(-x * x * 0.22) * (0.08 + wetSheen * 1.4) * smoothstep(2.0, -75.0, z);

        vec3 col = uAccent * (seamLine + lane1 + edgeRail + centerGlint);

        // Subtle cool slate tint in Stasis
        col = mix(col, col * vec3(0.86, 0.94, 1.08), uStasis * 0.35);

        float alpha = clamp((seamLine + lane1 + edgeRail + centerGlint) * distFade, 0.0, 0.95);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Studio-grade Brutalist 3D World:
 * - Real dynamic directional shadow mapping
 * - Custom GLSL wet-obsidian reflection & architectural floor shader
 * - Asymmetric cantilevered brutalist megastructures & volumetric light shafts
 */
export class World {
  constructor(scene, renderer) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.segments = [];
    this.floatingMonoliths = [];
    this.speedStreaks = [];
    this.scrollDist = 0;

    this.targetFogColor = new THREE.Color(SECTORS[0].fogColor);
    this.targetAccentColor = new THREE.Color(SECTORS[0].accent);
    this.targetFogDensity = SECTORS[0].fogDensity;

    if (renderer) {
      this.scene.environment = createMonolithEnvMap(renderer);
    }

    this._setupLighting();
    this._setupDistantBeacon();
    this._buildWetFloorShader();
    this._buildPooledCorridor();
    this._buildFloatingMonoliths();
    this._buildSpeedStreaks();
  }

  _setupLighting() {
    this.scene.background = new THREE.Color(COLORS.bg);
    this.scene.fog = new THREE.FogExp2(COLORS.fog, SECTORS[0].fogDensity);

    const hemi = new THREE.HemisphereLight(0x526585, 0x09090d, 1.1);
    this.scene.add(hemi);

    // Real Shadow-Casting Key Light
    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.0);
    this.keyLight.position.set(12, 26, 10);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    this.keyLight.shadow.camera.left = -14;
    this.keyLight.shadow.camera.right = 14;
    this.keyLight.shadow.camera.top = 18;
    this.keyLight.shadow.camera.bottom = -42;
    this.keyLight.shadow.bias = -0.0008;
    this.scene.add(this.keyLight);

    const coolRim = new THREE.DirectionalLight(0x7aa8d6, 0.95);
    coolRim.position.set(-18, 15, -12);
    this.scene.add(coolRim);

    this.backRim = new THREE.DirectionalLight(COLORS.amber, 1.35);
    this.backRim.position.set(0, 14, -70);
    this.scene.add(this.backRim);
  }

  _setupDistantBeacon() {
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(0, 26, -158);

    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x0c0d12,
      roughness: 0.45,
      metalness: 0.65,
    });
    const leftHalf = new THREE.Mesh(new THREE.BoxGeometry(8.5, 110, 10), towerMat);
    leftHalf.position.x = -5.8;
    beaconGroup.add(leftHalf);

    const rightHalf = new THREE.Mesh(new THREE.BoxGeometry(8.5, 110, 10), towerMat);
    rightHalf.position.x = 5.8;
    beaconGroup.add(rightHalf);

    this.beaconSlitMat = new THREE.MeshBasicMaterial({
      color: COLORS.amber,
      transparent: true,
      opacity: 0.9,
      fog: false,
    });
    const slit = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 100), this.beaconSlitMat);
    slit.position.z = 2;
    beaconGroup.add(slit);

    this.horizonRing = new THREE.Mesh(
      new THREE.RingGeometry(22, 22.6, 48),
      new THREE.MeshBasicMaterial({
        color: COLORS.gold,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.24,
        fog: false,
      })
    );
    this.horizonRing.position.set(0, -3, -6);
    beaconGroup.add(this.horizonRing);

    this.group.add(beaconGroup);
  }

  _buildWetFloorShader() {
    this.wetFloorMat = createWetFloorShaderMaterial();
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(TRACK.width + 0.1, 180), this.wetFloorMat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, 0.015, -70);
    this.group.add(plane);
  }

  _buildPooledCorridor() {
    // Shadow-receiving dark brutalist obsidian deck base
    const deckGeo = new THREE.BoxGeometry(TRACK.width, 0.8, TRACK.segmentLength);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x0d0e14,
      roughness: 0.26,
      metalness: 0.78,
      envMapIntensity: 1.25,
    });

    const railGeo = new THREE.BoxGeometry(0.24, 0.36, TRACK.segmentLength);
    this.railMat = new THREE.MeshStandardMaterial({
      color: 0x12131a,
      emissive: new THREE.Color(COLORS.gold),
      emissiveIntensity: 0.6,
      roughness: 0.2,
      metalness: 0.9,
    });

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x13141c,
      roughness: 0.54,
      metalness: 0.58,
      envMapIntensity: 1.0,
    });

    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x0e0f15,
      roughness: 0.38,
      metalness: 0.78,
    });

    this.slitMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(COLORS.gold),
      transparent: true,
      opacity: 0.85,
    });

    this.shaftMat = new THREE.MeshBasicMaterial({
      map: createShaftTexture(),
      color: new THREE.Color(COLORS.amber),
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const pillarMainGeo = new THREE.BoxGeometry(3.6, 46, 4.2);
    const buttressGeo = new THREE.BoxGeometry(2.2, 24, 2.8);
    const cantileverGeo = new THREE.BoxGeometry(6.8, 1.6, 3.0);
    const pillarSlitGeo = new THREE.BoxGeometry(0.12, 34, 0.14);
    const archTopGeo = new THREE.BoxGeometry(TRACK.width + 11.5, 1.8, 2.2);
    const shaftGeo = new THREE.PlaneGeometry(6.0, 22);

    for (let i = 0; i < TRACK.segmentCount; i++) {
      const seg = new THREE.Group();
      const zPos = TRACK.recycleZ - i * TRACK.segmentLength;
      seg.position.set(0, 0, zPos);

      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.position.y = -0.4;
      deck.receiveShadow = true;
      seg.add(deck);

      const railL = new THREE.Mesh(railGeo, this.railMat);
      railL.position.set(-TRACK.halfWidth - 0.08, 0.14, 0);
      seg.add(railL);

      const railR = new THREE.Mesh(railGeo, this.railMat);
      railR.position.set(TRACK.halfWidth + 0.08, 0.14, 0);
      seg.add(railR);

      // Asymmetric brutalist megastructures + slanted buttresses
      const leftX = -(TRACK.halfWidth + 4.1 + (i % 3) * 0.9);
      const rightX = TRACK.halfWidth + 4.1 + ((i + 1) % 3) * 0.9;

      const pLeft = new THREE.Mesh(pillarMainGeo, concreteMat);
      pLeft.position.set(leftX, 14, -4);
      seg.add(pLeft);

      const buttL = new THREE.Mesh(buttressGeo, darkMetalMat);
      buttL.position.set(leftX + 2.1, 6, -4);
      buttL.rotation.z = -0.18;
      seg.add(buttL);

      const slitL = new THREE.Mesh(pillarSlitGeo, this.slitMat);
      slitL.position.set(leftX + 1.82, 13, -4);
      seg.add(slitL);

      const pRight = new THREE.Mesh(pillarMainGeo, concreteMat);
      pRight.position.set(rightX, 14, 4);
      seg.add(pRight);

      const buttR = new THREE.Mesh(buttressGeo, darkMetalMat);
      buttR.position.set(rightX - 2.1, 6, 4);
      buttR.rotation.z = 0.18;
      seg.add(buttR);

      const slitR = new THREE.Mesh(pillarSlitGeo, this.slitMat);
      slitR.position.set(rightX - 1.82, 13, 4);
      seg.add(slitR);

      // Cantilevered brutalist overhang alternating sides
      const overSide = i % 2 === 0 ? -1 : 1;
      const cant = new THREE.Mesh(cantileverGeo, darkMetalMat);
      cant.position.set(overSide * (TRACK.halfWidth + 1.8), 9.5 + (i % 3) * 1.4, -2);
      seg.add(cant);

      // Monumental Overhead Arch + Volumetric Light Shaft
      if (i % 2 === 0) {
        const arch = new THREE.Mesh(archTopGeo, darkMetalMat);
        arch.position.set(0, 12.6, 0);
        seg.add(arch);

        const archAccent = new THREE.Mesh(
          new THREE.BoxGeometry(TRACK.width * 0.7, 0.1, 0.14),
          this.slitMat
        );
        archAccent.position.set(0, 11.65, 1.12);
        seg.add(archAccent);

        const shaft = new THREE.Mesh(shaftGeo, this.shaftMat);
        shaft.position.set(i % 4 === 0 ? -1.5 : 1.5, 7.6, 0.6);
        shaft.rotation.z = i % 4 === 0 ? -0.25 : 0.25;
        seg.add(shaft);
      }

      this.group.add(seg);
      this.segments.push(seg);
    }
  }

  _buildFloatingMonoliths() {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x14151e,
      roughness: 0.4,
      metalness: 0.72,
    });

    for (let i = 0; i < 22; i++) {
      const mGroup = new THREE.Group();
      const sx = 1.4 + Math.random() * 3.0;
      const sy = 6.0 + Math.random() * 14;
      const sz = 1.4 + Math.random() * 3.0;

      const body = new THREE.Mesh(geo, mat);
      body.scale.set(sx, sy, sz);
      mGroup.add(body);

      const accent = new THREE.Mesh(geo, this.slitMat);
      accent.scale.set(sx + 0.08, 0.12, sz + 0.08);
      accent.position.y = (Math.random() - 0.5) * sy * 0.5;
      mGroup.add(accent);

      this._randomizeMonolith(mGroup, -Math.random() * 175 + 10);
      this.group.add(mGroup);
      this.floatingMonoliths.push({
        mesh: mGroup,
        baseY: mGroup.position.y,
        phase: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.2,
        parallax: 0.45 + Math.random() * 0.35,
      });
    }
  }

  _randomizeMonolith(mesh, zPos) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const xDist = TRACK.halfWidth + 11 + Math.random() * 22;
    const yPos = 4 + Math.random() * 24;
    mesh.position.set(side * xDist, yPos, zPos);
    mesh.rotation.set((Math.random() - 0.5) * 0.18, Math.random() * Math.PI, (Math.random() - 0.5) * 0.12);
  }

  _buildSpeedStreaks() {
    const streakGeo = new THREE.BoxGeometry(0.045, 0.045, 6.8);
    this.streakMat = new THREE.MeshBasicMaterial({
      color: COLORS.amber,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
    });

    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(streakGeo, this.streakMat);
      this._randomizeStreak(mesh, -Math.random() * 140 + 15);
      this.group.add(mesh);
      this.speedStreaks.push({ mesh, speedMult: 1.4 + Math.random() * 0.65 });
    }
  }

  _randomizeStreak(mesh, zPos) {
    const onRail = Math.random() < 0.65;
    if (onRail) {
      const side = Math.random() < 0.5 ? -1 : 1;
      mesh.position.set(side * (TRACK.halfWidth + 0.16), 0.3 + Math.random() * 0.45, zPos);
    } else {
      mesh.position.set((Math.random() - 0.5) * (TRACK.width + 6), 2.5 + Math.random() * 8.5, zPos);
    }
  }

  setSector(sectorObj) {
    this.targetFogColor.setHex(sectorObj.fogColor);
    this.targetAccentColor.setHex(sectorObj.accent);
    this.targetFogDensity = sectorObj.fogDensity;
  }

  applyTheme(themeObj) {
    if (!themeObj) return;
    this.targetFogColor.setHex(themeObj.bg);
    this.targetAccentColor.setHex(themeObj.accent);
    this.scene.fog.color.setHex(themeObj.bg);
    this.scene.background.setHex(themeObj.bg);
  }

  update(speed, gameDt, elapsed, rawDt = 0.016, beatPulse = 0, combo = 1, player = null, stasisBlend = 0, blackoutDim = 0) {
    const dz = speed * gameDt;
    this.scrollDist += dz;
    const totalLength = TRACK.segmentCount * TRACK.segmentLength;

    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      seg.position.z += dz;
      if (seg.position.z > TRACK.recycleZ + TRACK.segmentLength * 0.35) {
        seg.position.z -= totalLength;
        seg.scale.x = Math.random() < 0.5 ? 1 : -1;
      }
    }

    for (let i = 0; i < this.floatingMonoliths.length; i++) {
      const m = this.floatingMonoliths[i];
      m.mesh.position.z += dz * m.parallax;
      m.mesh.position.y = m.baseY + Math.sin(elapsed * 0.8 + m.phase) * 0.85;
      m.mesh.rotation.y += m.rotSpeed * gameDt;
      if (m.mesh.position.z > 24) {
        this._randomizeMonolith(m.mesh, -160 - Math.random() * 35);
        m.baseY = m.mesh.position.y;
      }
    }

    for (let i = 0; i < this.speedStreaks.length; i++) {
      const s = this.speedStreaks[i];
      s.mesh.position.z += dz * s.speedMult;
      if (s.mesh.position.z > 18) {
        this._randomizeStreak(s.mesh, -125 - Math.random() * 35);
      }
    }

    if (this.horizonRing) {
      this.horizonRing.rotation.z += gameDt * 0.08 + rawDt * 0.02;
    }

    // Update GLSL Wet-Obsidian Floor Shader Uniforms
    this.wetFloorMat.uniforms.uScroll.value = this.scrollDist;
    this.wetFloorMat.uniforms.uTime.value = elapsed;
    this.wetFloorMat.uniforms.uBeat.value = beatPulse;
    this.wetFloorMat.uniforms.uStasis.value = stasisBlend;
    this.wetFloorMat.uniforms.uAccent.value.copy(this.slitMat.color);
    if (player) {
      this.wetFloorMat.uniforms.uPlayerPos.value.set(player.x, player.y, 0);
    }

    const lerpRate = Math.min(1, rawDt * 1.4);
    this.scene.fog.color.lerp(this.targetFogColor, lerpRate);
    this.scene.background.lerp(this.targetFogColor, lerpRate);
    this.scene.fog.density += (this.targetFogDensity - this.scene.fog.density) * lerpRate;

    const comboBoost = Math.min(1, (combo - 1) / 5);
    const vis = Math.max(0.08, 1 - blackoutDim);
    this.slitMat.color.lerp(this.targetAccentColor, lerpRate);
    this.slitMat.opacity = Math.min(1, (0.62 + beatPulse * 0.3 + comboBoost * 0.22) * vis);

    this.shaftMat.color.lerp(this.targetAccentColor, lerpRate);
    this.shaftMat.opacity = (0.24 + beatPulse * 0.16 + comboBoost * 0.14) * vis;

    this.railMat.emissive.lerp(this.targetAccentColor, lerpRate);
    this.railMat.emissiveIntensity = (0.5 + beatPulse * 0.5 + comboBoost * 0.45) * vis;

    this.backRim.color.lerp(this.targetAccentColor, lerpRate);
    this.backRim.intensity = (1.2 + beatPulse * 0.45 + comboBoost * 0.35) * vis;

    if (this.beaconSlitMat) {
      this.beaconSlitMat.color.lerp(this.targetAccentColor, lerpRate);
      this.beaconSlitMat.opacity = (0.72 + beatPulse * 0.25 + Math.sin(elapsed * 2.0) * 0.06) * vis;
    }
  }
}
