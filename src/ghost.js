import * as THREE from 'three';
import { COLORS, GAME } from './config.js';

/**
 * Records the player's best run as compact [time, dist, x, y] samples
 * and renders a sleek translucent golden wireframe Ghost Vessel ahead/beside the player!
 */
export class GhostSystem {
  constructor(scene) {
    this.recording = [];
    this.playback = this._loadGhost();
    this.recordAcc = 0;

    const geo = new THREE.ConeGeometry(0.42, 1.35, 4);
    geo.rotateX(-Math.PI / 2);
    geo.rotateZ(Math.PI / 4);

    const mat = new THREE.MeshBasicMaterial({
      color: COLORS.amber,
      wireframe: true,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.scale.set(1.05, 0.52, 1.0);
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  _loadGhost() {
    try {
      const raw = localStorage.getItem(GAME.storageGhostKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  saveIfBest() {
    if (this.recording.length < 8) return;
    this.playback = this.recording.slice(0, 600);
    try {
      localStorage.setItem(GAME.storageGhostKey, JSON.stringify(this.playback));
    } catch {}
  }

  reset() {
    this.recording = [];
    this.recordAcc = 0;
    this.mesh.visible = false;
  }

  update(gameTime, currentDist, player, gameDt) {
    // Record sample every 0.12s of gameTime (capped at 600 samples)
    this.recordAcc += gameDt;
    if (this.recordAcc >= 0.12 && this.recording.length < 600) {
      this.recordAcc = 0;
      this.recording.push([
        Number(gameTime.toFixed(2)),
        Number(currentDist.toFixed(1)),
        Number(player.x.toFixed(2)),
        Number(player.y.toFixed(2)),
      ]);
    }

    // Playback saved best run relative to current player distance
    if (this.playback.length < 2) {
      this.mesh.visible = false;
      return;
    }

    // Find bracketed sample by gameTime
    let idx = 0;
    while (idx < this.playback.length - 2 && this.playback[idx + 1][0] < gameTime) {
      idx++;
    }
    const a = this.playback[idx];
    const b = this.playback[idx + 1];
    if (!a || !b || gameTime > b[0] + 0.5) {
      this.mesh.visible = false;
      return;
    }

    const span = Math.max(0.001, b[0] - a[0]);
    const t = Math.max(0, Math.min(1, (gameTime - a[0]) / span));
    const gDist = a[1] + (b[1] - a[1]) * t;
    const gx = a[2] + (b[2] - a[2]) * t;
    const gy = a[3] + (b[3] - a[3]) * t;

    // World Z relative to player (negative Z is ahead of player)
    const relZ = -(gDist - currentDist);
    if (relZ < -95 || relZ > 6) {
      this.mesh.visible = false;
      return;
    }

    this.mesh.visible = true;
    this.mesh.position.set(gx, gy, relZ);
  }
}
