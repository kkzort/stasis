import * as THREE from 'three';
import { COLORS, PLAYER, TRACK } from './config.js';

/**
 * Builds a beveled stealth delta-wing silhouette via ExtrudeGeometry
 * so the hero vessel has real aerodynamic facets & specular bevel highlights.
 */
function createStealthWingGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.92);       // sharp forward nose
  shape.lineTo(0.24, 0.22);
  shape.lineTo(0.84, -0.44);   // right swept wingtip
  shape.lineTo(0.62, -0.58);
  shape.lineTo(0.22, -0.34);
  shape.lineTo(0, -0.52);      // tail notch
  shape.lineTo(-0.22, -0.34);
  shape.lineTo(-0.62, -0.58);
  shape.lineTo(-0.84, -0.44);  // left swept wingtip
  shape.lineTo(-0.24, 0.22);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.07, 0.15);
  return geo;
}

/**
 * Hero Stealth Data Vessel:
 * - Beveled ExtrudeGeometry aerodynamic hull casting real dynamic shadows
 * - Glowing dorsal energy spine & pulsing golden core
 * - Diegetic 3D Stasis Energy Ring orbiting below the craft
 * - 3D Near-Miss Shock-Ring & continuous liquid-gold energy ribbon
 */
export class Player {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.position.set(0, PLAYER.baseY, 0);
    scene.add(this.group);

    this.x = 0;
    this.targetX = 0;
    this.y = PLAYER.baseY;
    this.vy = 0;
    this.isGrounded = true;
    this.lateralVelocity = 0;
    this.alive = true;

    this.jumpBufferTimer = 0;
    this.justLanded = false;
    this.hasShield = false;
    this.invulnTimer = 0;
    this.dashTimer = 0;
    this.shipId = 'valkyrie';
    this.shockwaveLife = 0;
    this.nearMissRingLife = 0;

    this._buildMesh(scene);
    this._buildSmoothRibbon(scene);
  }

  _buildMesh(scene) {
    this.visual = new THREE.Group();
    this.group.add(this.visual);

    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x15161e,
      roughness: 0.16,
      metalness: 0.94,
      envMapIntensity: 1.8,
    });

    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x0a0b10,
      roughness: 0.08,
      metalness: 0.98,
      envMapIntensity: 2.0,
    });

    const goldCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfff3cc,
      emissive: COLORS.amber,
      emissiveIntensity: 2.1,
      roughness: 0.12,
      metalness: 0.25,
    });

    // Beveled Stealth Delta-Wing Hull (Valkyrie)
    this.hullValkyrie = new THREE.Mesh(createStealthWingGeometry(), chassisMat);
    this.hullValkyrie.castShadow = false;
    this.visual.add(this.hullValkyrie);

    // Alternate Silhouette 2: Apex (Twin-Pronged Forward Spear)
    this.hullApex = new THREE.Group();
    const prongGeo = new THREE.BoxGeometry(0.16, 0.14, 1.55);
    const pL = new THREE.Mesh(prongGeo, chassisMat); pL.position.set(-0.34, 0, -0.08);
    const pR = new THREE.Mesh(prongGeo, chassisMat); pR.position.set(0.34, 0, -0.08);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.55), chassisMat); bridge.position.set(0, 0, 0.25);
    this.hullApex.add(pL, pR, bridge);
    this.hullApex.visible = false;
    this.visual.add(this.hullApex);

    // Alternate Silhouette 3: Monolith (Floating Faceted Ring Vessel)
    this.hullMonolith = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.085, 6, 6), chassisMat);
    ring.rotation.x = Math.PI / 2;
    this.hullMonolith.add(ring);
    this.hullMonolith.visible = false;
    this.visual.add(this.hullMonolith);

    // Alternate Silhouette 4: Spectre (Swept Phantom Stealth)
    this.hullSpectre = new THREE.Group();
    const specMain = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.55, 4), chassisMat);
    specMain.rotation.x = -Math.PI / 2;
    specMain.scale.set(1.25, 1.0, 0.28);
    this.hullSpectre.add(specMain);
    this.hullSpectre.visible = false;
    this.visual.add(this.hullSpectre);

    // Alternate Silhouette 5: Ronin (Wide Katana-Wing Blade)
    this.hullRonin = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.42), chassisMat);
    blade.position.set(0, 0, -0.05);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 1.45), chassisMat);
    this.hullRonin.add(blade, spine);
    this.hullRonin.visible = false;
    this.visual.add(this.hullRonin);

    // Alternate Silhouette 6: Chronos (Dual-Orbit Time Core)
    this.hullChronos = new THREE.Group();
    const outerDiamond = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 6, 4), chassisMat);
    outerDiamond.rotation.x = Math.PI / 2;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 6, 16), goldCoreMat);
    innerRing.rotation.x = Math.PI / 2;
    this.hullChronos.add(outerDiamond, innerRing);
    this.hullChronos.visible = false;
    this.visual.add(this.hullChronos);

    // Sculpted Dorsal Canopy Ridge (shown on sleek hull ships, hidden on ring ships)
    const canopyGeo = new THREE.ConeGeometry(0.22, 1.05, 4);
    canopyGeo.rotateX(-Math.PI / 2);
    canopyGeo.rotateZ(Math.PI / 4);
    this.canopy = new THREE.Mesh(canopyGeo, canopyMat);
    this.canopy.scale.set(0.95, 0.62, 1.0);
    this.canopy.position.set(0, 0.12, -0.05);
    this.visual.add(this.canopy);

    // Compact character-sized contact shadow directly beneath the ship
    this.contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.44, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.set(0, 0.03, 0);
    scene.add(this.contactShadow);

    // Recessed Golden Spine Energy Vein
    this.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), goldCoreMat);
    this.core.scale.set(0.75, 0.85, 2.1);
    this.core.position.set(0, 0.14, 0.12);
    this.visual.add(this.core);

    // Subtle wingtip accent filaments
    const tipMat = new THREE.MeshBasicMaterial({ color: COLORS.amber });
    const tipGeo = new THREE.BoxGeometry(0.035, 0.03, 0.36);
    const tipL = new THREE.Mesh(tipGeo, tipMat);
    tipL.position.set(-0.75, -0.01, 0.52);
    tipL.rotation.y = 0.55;
    this.visual.add(tipL);

    const tipR = new THREE.Mesh(tipGeo, tipMat);
    tipR.position.set(0.75, -0.01, 0.52);
    tipR.rotation.y = -0.55;
    this.visual.add(tipR);

    // Twin Rear Additive Plasma Thrusters
    const thrusterGeo = new THREE.ConeGeometry(0.085, 0.72, 10);
    thrusterGeo.rotateX(Math.PI / 2);
    const thrusterMat = new THREE.MeshBasicMaterial({
      color: COLORS.amber,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.thrusterL = new THREE.Mesh(thrusterGeo, thrusterMat);
    this.thrusterL.position.set(-0.2, -0.01, 0.82);
    this.visual.add(this.thrusterL);

    this.thrusterR = new THREE.Mesh(thrusterGeo, thrusterMat);
    this.thrusterR.position.set(0.2, -0.01, 0.82);
    this.visual.add(this.thrusterR);

    // Overdrive Golden Shield
    this.shieldMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95, 1),
      new THREE.MeshBasicMaterial({
        color: COLORS.amber,
        wireframe: true,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
      })
    );
    this.shieldMesh.visible = false;
    this.visual.add(this.shieldMesh);

    // Diegetic 3D Stasis Ring (expands & glows around craft when Stasis engages)
    this.stasisRing = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 0.94, 48),
      new THREE.MeshBasicMaterial({
        color: COLORS.gold,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      })
    );
    this.stasisRing.rotation.x = Math.PI / 2;
    this.stasisRing.position.y = -0.22;
    this.group.add(this.stasisRing);

    // Diegetic 3D Near-Miss Shock-Ring (bursts outward cleanly on Near-Miss)
    this.nearMissRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.64, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffe49e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.nearMissRing.position.set(0, 0, 0);
    this.group.add(this.nearMissRing);

    // Landing Shockwave Ring
    this.shockwave = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.55, 32),
      new THREE.MeshBasicMaterial({
        color: COLORS.amber,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.shockwave.rotation.x = -Math.PI / 2;
    this.shockwave.position.y = 0.04;
    scene.add(this.shockwave);

    // Warm ship core point light (illuminates ship & nearby rails cleanly)
    this.coreLight = new THREE.PointLight(COLORS.amber, 2.4, 9, 1.6);
    this.coreLight.position.set(0, 0.42, 0.15);
    this.group.add(this.coreLight);
  }

  _buildSmoothRibbon(scene) {
    this.trailCount = 22;
    this.trailPoints = Array.from({ length: this.trailCount }, () => ({ x: 0, y: PLAYER.baseY }));

    const positions = new Float32Array(this.trailCount * 2 * 3);
    const colors = new Float32Array(this.trailCount * 2 * 3);
    const indices = [];

    for (let i = 0; i < this.trailCount - 1; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }

    const baseCol = new THREE.Color(COLORS.amber);
    for (let i = 0; i < this.trailCount; i++) {
      const fade = Math.pow(1 - i / (this.trailCount - 1), 1.8);
      for (let side = 0; side < 2; side++) {
        const idx = (i * 2 + side) * 3;
        colors[idx] = baseCol.r * fade;
        colors[idx + 1] = baseCol.g * fade;
        colors[idx + 2] = baseCol.b * fade;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);

    this.ribbonMesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.ribbonMesh.frustumCulled = false;
    scene.add(this.ribbonMesh);
  }

  _updateRibbonGeometry() {
    const pos = this.ribbonMesh.geometry.attributes.position.array;
    for (let i = 0; i < this.trailCount; i++) {
      const pt = this.trailPoints[i];
      const frac = 1 - i / (this.trailCount - 1);
      const halfWidth = 0.20 * frac;
      const z = 0.78 + i * 0.34;
      const base = i * 6;
      pos[base] = pt.x - halfWidth;
      pos[base + 1] = pt.y;
      pos[base + 2] = z;
      pos[base + 3] = pt.x + halfWidth;
      pos[base + 4] = pt.y;
      pos[base + 5] = z;
    }
    this.ribbonMesh.geometry.attributes.position.needsUpdate = true;
  }

  setShip(shipId, accentHex = COLORS.amber) {
    this.shipId = shipId || 'valkyrie';
    this.hullValkyrie.visible = this.shipId === 'valkyrie';
    this.hullApex.visible = this.shipId === 'apex';
    this.hullMonolith.visible = this.shipId === 'monolith';
    if (this.hullSpectre) this.hullSpectre.visible = this.shipId === 'spectre';
    if (this.hullRonin) this.hullRonin.visible = this.shipId === 'ronin';
    if (this.hullChronos) this.hullChronos.visible = this.shipId === 'chronos';
    if (this.canopy) this.canopy.visible = this.shipId !== 'monolith' && this.shipId !== 'chronos';
    if (this.core && this.core.material) this.core.material.emissive.setHex(accentHex);
  }

  triggerDash(duration = 0.24) {
    if (!this.alive || this.dashTimer > 0) return false;
    this.dashTimer = duration;
    this.nearMissRingLife = 1.0;
    return true;
  }

  triggerNearMissRing() {
    this.nearMissRingLife = 1.0;
  }

  reset() {
    this.x = 0;
    this.targetX = 0;
    this.y = PLAYER.baseY;
    this.vy = 0;
    this.isGrounded = true;
    this.lateralVelocity = 0;
    this.alive = true;
    this.jumpBufferTimer = 0;
    this.justLanded = false;
    this.hasShield = false;
    this.invulnTimer = 0;
    this.dashTimer = 0;
    this.shockwaveLife = 0;
    this.nearMissRingLife = 0;
    this.shieldMesh.visible = false;
    this.shockwave.material.opacity = 0;
    this.nearMissRing.material.opacity = 0;
    this.visual.visible = true;
    this.ribbonMesh.visible = true;
    if (this.contactShadow) this.contactShadow.visible = true;
    this.group.position.set(0, PLAYER.baseY, 0);
    this.visual.rotation.set(0, 0, 0);

    for (let i = 0; i < this.trailCount; i++) {
      this.trailPoints[i].x = 0;
      this.trailPoints[i].y = PLAYER.baseY;
    }
    this._updateRibbonGeometry();
  }

  setShield(active) {
    this.hasShield = active;
    this.shieldMesh.visible = active;
  }

  consumeShield() {
    this.hasShield = false;
    this.shieldMesh.visible = false;
    this.invulnTimer = 1.1;
  }

  hideOnCrash() {
    this.alive = false;
    this.visual.visible = false;
    this.shieldMesh.visible = false;
    this.ribbonMesh.visible = false;
    if (this.contactShadow) this.contactShadow.visible = false;
  }

  setTargetX(x) {
    this.targetX = Math.max(-TRACK.playableHalfWidth, Math.min(TRACK.playableHalfWidth, x));
  }

  nudgeTargetX(dx) {
    this.setTargetX(this.targetX + dx);
  }

  requestJump() {
    if (!this.alive) return false;
    if (this.isGrounded) {
      this.vy = PLAYER.jumpVelocity;
      this.isGrounded = false;
      this.jumpBufferTimer = 0;
      return true;
    }
    this.jumpBufferTimer = PLAYER.jumpBufferMs / 1000;
    return false;
  }

  update(gameDt, rawDt, timeScale, elapsed, attractMode = false) {
    this.justLanded = false;

    if (this.shockwaveLife > 0) {
      this.shockwaveLife = Math.max(0, this.shockwaveLife - rawDt * 2.8);
      this.shockwave.scale.setScalar(1 + (1 - this.shockwaveLife) * 3.4);
      this.shockwave.material.opacity = this.shockwaveLife * 0.65;
    }

    if (this.nearMissRingLife > 0) {
      this.nearMissRingLife = Math.max(0, this.nearMissRingLife - rawDt * 3.2);
      this.nearMissRing.scale.setScalar(1 + (1 - this.nearMissRingLife) * 3.6);
      this.nearMissRing.material.opacity = this.nearMissRingLife * 0.85;
    }

    if (!this.alive) return { jumpedFromBuffer: false };

    if (attractMode) {
      this.targetX = Math.sin(elapsed * 0.65) * 1.4;
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - rawDt);
      this.visual.scale.set(0.86, 0.86, 1.38);
    } else {
      this.visual.scale.set(1, 1, 1);
    }

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - rawDt);
      this.visual.visible = Math.floor(this.invulnTimer * 18) % 2 === 0;
      if (this.invulnTimer === 0) this.visual.visible = true;
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - rawDt);
    }

    const baseLat = this.shipId === 'apex' ? 18.5 : PLAYER.lateralLerp;
    const steerRate = baseLat * (0.18 + 0.82 * timeScale);
    const alpha = 1 - Math.exp(-steerRate * rawDt);
    const prevX = this.x;
    this.x += (this.targetX - this.x) * alpha;
    this.lateralVelocity = rawDt > 0.0001 ? (this.x - prevX) / rawDt : 0;

    let jumpedFromBuffer = false;
    if (!this.isGrounded) {
      this.y += this.vy * gameDt;
      this.vy -= PLAYER.gravity * gameDt;
      if (this.y <= PLAYER.baseY) {
        this.y = PLAYER.baseY;
        this.vy = 0;
        this.isGrounded = true;
        this.justLanded = true;
        this.shockwave.position.set(this.x, 0.04, 0);
        this.shockwaveLife = 1.0;

        if (this.jumpBufferTimer > 0) {
          this.vy = PLAYER.jumpVelocity;
          this.isGrounded = false;
          this.jumpBufferTimer = 0;
          jumpedFromBuffer = true;
        }
      }
    }

    const hoverOffset = this.isGrounded ? Math.sin(elapsed * 4.5) * 0.045 : 0;
    this.group.position.set(this.x, this.y + hoverOffset, 0);
    if (this.contactShadow) {
      this.contactShadow.visible = this.alive;
      this.contactShadow.position.set(this.x, 0.03, 0);
      const hFade = Math.max(0.2, 1 - (this.y - PLAYER.baseY) * 0.22);
      this.contactShadow.scale.setScalar(hFade);
      this.contactShadow.material.opacity = 0.42 * hFade;
    }

    const targetBank = Math.max(-0.52, Math.min(0.52, -this.lateralVelocity * 0.04));
    const targetPitch = this.isGrounded ? 0 : Math.max(-0.32, Math.min(0.36, this.vy * 0.028));
    this.visual.rotation.z += (targetBank - this.visual.rotation.z) * Math.min(1, rawDt * 14);
    this.visual.rotation.x += (targetPitch - this.visual.rotation.x) * Math.min(1, rawDt * 12);

    const flameLen = (0.5 + 0.6 * timeScale) * (0.9 + Math.sin(elapsed * 30) * 0.12);
    this.thrusterL.scale.set(1, 1, flameLen);
    this.thrusterR.scale.set(1, 1, flameLen);

    if (this.hasShield) {
      this.shieldMesh.rotation.y += rawDt * 1.4;
      this.shieldMesh.rotation.x += rawDt * 0.8;
    }

    const stasisBlend = Math.max(0, Math.min(1, (1 - timeScale) / 0.95));
    this.stasisRing.scale.setScalar(1.0 + stasisBlend * 0.68);
    this.stasisRing.material.opacity = stasisBlend * 0.58;
    this.stasisRing.rotation.z += rawDt * 1.2;

    for (let i = this.trailCount - 1; i > 0; i--) {
      const follow = Math.min(1, gameDt * 32 + 0.06);
      this.trailPoints[i].x += (this.trailPoints[i - 1].x - this.trailPoints[i].x) * follow;
      this.trailPoints[i].y += (this.trailPoints[i - 1].y - this.trailPoints[i].y) * follow;
    }
    this.trailPoints[0].x = this.x;
    this.trailPoints[0].y = this.y + hoverOffset - 0.02;
    this._updateRibbonGeometry();

    return { jumpedFromBuffer };
  }
}
