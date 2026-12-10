import * as THREE from 'three';
import { COLORS, PLAYER, TRACK } from './config.js';

/**
 * Monumental Brutalist "Monolith Eye" Hunter Drone Boss.
 * Appears every ~950m for 4 precision laser salvos:
 * 1) Descends ahead of the corridor
 * 2) Tracks player X, locks on with a thin amber telegraph beam (0.85s)
 * 3) Fires a crimson laser lance down the lane (0.45s) — dodge or Phase Dash!
 * 4) Surviving all salvos repels the drone with a massive golden bonus!
 */
export class HunterBoss {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.active = false;
    this.phase = 'idle'; // 'entering' | 'track' | 'lock' | 'fire' | 'leaving'
    this.phaseTimer = 0;
    this.salvosLeft = 0;
    this.targetX = 0;
    this.x = 0;
    this.y = 14;
    this.z = -38;
    this.hitThisSalvo = false;
    this.phasedThisSalvo = false;

    this._buildMesh();
  }

  _buildMesh() {
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x13141c,
      roughness: 0.25,
      metalness: 0.88,
      envMapIntensity: 1.5,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: COLORS.crimson });
    const ringMat = new THREE.MeshBasicMaterial({
      color: COLORS.amber,
      wireframe: true,
      transparent: true,
      opacity: 0.65,
    });

    // Sculpted Monolith Eye Core
    this.body = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), hullMat);
    outer.scale.set(1.25, 0.85, 0.9);
    this.body.add(outer);

    this.gyro = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.08, 6, 6), ringMat);
    this.body.add(this.gyro);

    this.eye = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 12), eyeMat);
    this.eye.position.z = 1.45;
    this.body.add(this.eye);

    this.group.add(this.body);

    // Telegraph Amber Targeting Beam (runs along the lane floor)
    this.telegraph = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 50),
      new THREE.MeshBasicMaterial({
        color: COLORS.amber,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.telegraph.rotation.x = -Math.PI / 2;
    this.telegraph.position.set(0, 0.06, -15);
    this.group.add(this.telegraph);

    // Lethal Crimson Lance Beam
    this.lance = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 52, 10),
      new THREE.MeshBasicMaterial({
        color: COLORS.crimson,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.lance.rotation.x = Math.PI / 2;
    this.lance.position.set(0, 0.95, -15);
    this.group.add(this.lance);
  }

  start(salvoCount = 3) {
    this.active = true;
    this.group.visible = true;
    this.phase = 'entering';
    this.phaseTimer = 1.4;
    this.salvosLeft = salvoCount;
    this.x = 0;
    this.y = 15;
    this.z = -36;
    this.telegraph.material.opacity = 0;
    this.lance.material.opacity = 0;
    this.body.position.set(this.x, this.y, this.z);
  }

  reset() {
    this.active = false;
    this.phase = 'idle';
    this.group.visible = false;
    this.telegraph.material.opacity = 0;
    this.lance.material.opacity = 0;
  }

  /**
   * Returns { hit, phased, nearMiss, defeated, beamFired }
   */
  update(gameDt, rawDt, player) {
    const out = { hit: false, phased: false, nearMiss: false, defeated: false, beamFired: false };
    if (!this.active) return out;

    this.gyro.rotation.z += gameDt * 1.8 + rawDt * 0.35;
    this.gyro.rotation.x = Math.sin(performance.now() * 0.002) * 0.4;
    this.phaseTimer -= gameDt;

    if (this.phase === 'entering') {
      this.y += (5.2 - this.y) * Math.min(1, gameDt * 3.5 + rawDt * 0.6);
      this.body.position.set(this.x, this.y, this.z);
      if (this.phaseTimer <= 0) {
        this.phase = 'track';
        this.phaseTimer = 1.1;
      }
      return out;
    }

    if (this.phase === 'track') {
      // Smoothly track player lane
      this.x += (player.x - this.x) * Math.min(1, gameDt * 3.4);
      this.x = Math.max(-TRACK.playableHalfWidth + 0.3, Math.min(TRACK.playableHalfWidth - 0.3, this.x));
      this.body.position.set(this.x, 5.2 + Math.sin(performance.now() * 0.004) * 0.35, this.z);
      this.telegraph.position.x = this.x;
      this.telegraph.material.opacity = 0.25 + Math.sin(performance.now() * 0.02) * 0.1;

      if (this.phaseTimer <= 0) {
        this.phase = 'lock';
        this.phaseTimer = 0.72; // Fixed lock window so player can dodge or Stasis-read!
        this.targetX = this.x;
        this.hitThisSalvo = false;
        this.phasedThisSalvo = false;
      }
      return out;
    }

    if (this.phase === 'lock') {
      this.body.position.set(this.targetX, 5.2, this.z);
      this.telegraph.position.x = this.targetX;
      this.telegraph.material.opacity = 0.55 + Math.sin(performance.now() * 0.05) * 0.25;
      if (this.phaseTimer <= 0) {
        this.phase = 'fire';
        this.phaseTimer = 0.45;
        this.telegraph.material.opacity = 0;
        this.lance.position.x = this.targetX;
        this.lance.material.opacity = 0.92;
        out.beamFired = true;
      }
      return out;
    }

    if (this.phase === 'fire') {
      this.lance.position.x = this.targetX;
      this.lance.material.opacity = Math.max(0, (this.phaseTimer / 0.45) * 0.95);
      const distX = Math.abs(player.x - this.targetX);
      if (player.alive && !this.hitThisSalvo) {
        if (distX < 0.58 + PLAYER.hurtHalfX * 0.5 && player.y < 2.2) {
          if (player.dashTimer > 0) {
            if (!this.phasedThisSalvo) {
              this.phasedThisSalvo = true;
              out.phased = true;
            }
          } else if (player.invulnTimer <= 0) {
            this.hitThisSalvo = true;
            out.hit = true;
          }
        }
      }

      if (this.phaseTimer <= 0) {
        this.lance.material.opacity = 0;
        if (!this.hitThisSalvo && !this.phasedThisSalvo && distX < 1.85) {
          out.nearMiss = true;
        }
        this.salvosLeft--;
        if (this.salvosLeft <= 0) {
          this.phase = 'leaving';
          this.phaseTimer = 1.2;
          out.defeated = true;
        } else {
          this.phase = 'track';
          this.phaseTimer = 0.95;
        }
      }
      return out;
    }

    if (this.phase === 'leaving') {
      this.y += gameDt * 18 + rawDt * 4;
      this.body.position.set(this.x, this.y, this.z);
      if (this.phaseTimer <= 0) {
        this.reset();
      }
    }

    return out;
  }
}
