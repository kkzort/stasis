import * as THREE from 'three';
import { COLORS } from './config.js';

/**
 * Object-pooled InstancedMesh 3D geometric particle system
 * for Near-Miss golden sparks, ambient dust motes, and crash shatters.
 */
export class ParticleSystem {
  constructor(scene) {
    this.maxBurst = 140;
    this.burstParticles = [];
    this.dummy = new THREE.Object3D();

    const shardGeo = new THREE.OctahedronGeometry(0.11, 0);
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });

    this.instanced = new THREE.InstancedMesh(shardGeo, shardMat, this.maxBurst);
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    const goldColor = new THREE.Color(COLORS.amber);
    for (let i = 0; i < this.maxBurst; i++) {
      this.instanced.setMatrixAt(i, zeroMatrix);
      this.instanced.setColorAt(i, goldColor);
      this.burstParticles.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0,
        maxLife: 0.5,
        scale: 1,
        rx: 0, ry: 0,
      });
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    scene.add(this.instanced);

    this.cursor = 0;
    this._buildAmbientDust(scene);
  }

  _buildAmbientDust(scene) {
    const count = 110;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = 0.5 + Math.random() * 11;
      positions[i * 3 + 2] = -Math.random() * 110 + 12;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: COLORS.gold,
      size: 0.11,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.dust = new THREE.Points(geo, mat);
    scene.add(this.dust);
  }

  spawnNearMissSparks(x, y, z) {
    const gold = new THREE.Color(COLORS.amber);
    const white = new THREE.Color(COLORS.white);

    for (let i = 0; i < 24; i++) {
      const p = this.burstParticles[this.cursor];
      this.cursor = (this.cursor + 1) % this.maxBurst;

      const angle = Math.random() * Math.PI * 2;
      const speed = 3.5 + Math.random() * 7.5;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.35;
      p.y = y + (Math.random() - 0.5) * 0.35;
      p.z = z;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed * 0.75 + 2.2;
      p.vz = 4 + Math.random() * 10;
      p.life = 0;
      p.maxLife = 0.38 + Math.random() * 0.24;
      p.scale = 0.65 + Math.random() * 0.9;
      p.rx = Math.random() * 6;
      p.ry = Math.random() * 6;

      this.instanced.setColorAt(this.cursor === 0 ? this.maxBurst - 1 : this.cursor - 1, i % 3 === 0 ? white : gold);
    }
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
  }

  spawnCrashExplosion(x, y, z) {
    const crimson = new THREE.Color(COLORS.crimson);
    const amber = new THREE.Color(COLORS.amber);

    for (let i = 0; i < 48; i++) {
      const idx = this.cursor;
      const p = this.burstParticles[idx];
      this.cursor = (this.cursor + 1) % this.maxBurst;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const speed = 4 + Math.random() * 12;

      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.sin(phi) * Math.cos(theta) * speed;
      p.vy = Math.abs(Math.cos(phi)) * speed + 2.5;
      p.vz = Math.sin(phi) * Math.sin(theta) * speed;
      p.life = 0;
      p.maxLife = 0.65 + Math.random() * 0.45;
      p.scale = 0.9 + Math.random() * 1.4;
      p.rx = Math.random() * 6;
      p.ry = Math.random() * 6;

      this.instanced.setColorAt(idx, i % 2 === 0 ? crimson : amber);
    }
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
  }

  clear() {
    const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxBurst; i++) {
      this.burstParticles[i].active = false;
      this.instanced.setMatrixAt(i, zeroMatrix);
    }
    this.instanced.instanceMatrix.needsUpdate = true;
  }

  update(speed, gameDt, rawDt) {
    // Sparks run mostly on gameDt with a tiny rawDt floor so they shimmer dramatically in Stasis
    const dt = Math.max(gameDt, rawDt * 0.08);
    let dirty = false;

    for (let i = 0; i < this.maxBurst; i++) {
      const p = this.burstParticles[i];
      if (!p.active) continue;

      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.instanced.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 14 * dt;

      const t = 1 - p.life / p.maxLife;
      const s = p.scale * t;
      this.dummy.position.set(p.x, Math.max(0.06, p.y), p.z);
      this.dummy.rotation.set(p.rx + p.life * 8, p.ry + p.life * 6, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this.dummy.matrix);
    }

    if (dirty) {
      this.instanced.instanceMatrix.needsUpdate = true;
    }

    // Drift ambient golden dust
    const posAttr = this.dust.geometry.attributes.position;
    const arr = posAttr.array;
    const dz = speed * gameDt * 0.55;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 2] += dz;
      if (arr[i + 2] > 14) {
        arr[i + 2] = -105 - Math.random() * 20;
        arr[i] = (Math.random() - 0.5) * 18;
      }
    }
    posAttr.needsUpdate = true;
  }
}
