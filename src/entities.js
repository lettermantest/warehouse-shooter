import * as THREE from 'three';

export const ENEMY_TYPES = {
  shambler: {
    name: 'Shambler',
    hp: 38,
    speed: 9.5,
    damage: 10,
    radius: 1.3,
    height: 5.8,
    cash: 15,
    attackRange: 4.0,
    attackCd: 1.0,
    color: 0x5c7a58,
    accent: 0x2b3629,
    eye: 0xffd23f,
    ranged: false,
  },
  runner: {
    name: 'Runner',
    hp: 24,
    speed: 17.5,
    damage: 8,
    radius: 1.1,
    height: 4.6,
    cash: 22,
    attackRange: 3.6,
    attackCd: 0.75,
    color: 0xc25b30,
    accent: 0x3b1f16,
    eye: 0xff4020,
    ranged: false,
  },
  gunner: {
    name: 'Gunner',
    hp: 55,
    speed: 7.5,
    damage: 9,
    radius: 1.4,
    height: 6.1,
    cash: 32,
    attackRange: 42,
    attackCd: 1.75,
    color: 0x455a75,
    accent: 0x1d2530,
    eye: 0x45e8ff,
    ranged: true,
  },
  loader: {
    name: 'Loader',
    hp: 155,
    speed: 5.4,
    damage: 20,
    radius: 2.0,
    height: 7.6,
    cash: 65,
    attackRange: 5.2,
    attackCd: 1.4,
    color: 0x8f6b24,
    accent: 0x2b2416,
    eye: 0xff2b2b,
    ranged: false,
  },
};

export function pickEnemyType(wave) {
  const r = Math.random();
  if (wave === 1) {
    return r < 0.72 ? 'shambler' : 'runner';
  }
  if (wave === 2) {
    if (r < 0.45) return 'shambler';
    if (r < 0.72) return 'runner';
    if (r < 0.90) return 'gunner';
    return 'loader';
  }
  const gunnerChance = Math.min(0.28, 0.16 + wave * 0.015);
  const loaderChance = Math.min(0.2, 0.08 + wave * 0.012);
  const runnerChance = 0.28;
  if (r < gunnerChance) return 'gunner';
  if (r < gunnerChance + loaderChance) return 'loader';
  if (r < gunnerChance + loaderChance + runnerChance) return 'runner';
  return 'shambler';
}

const geoCache = {
  body: new THREE.BoxGeometry(2.1, 2.8, 1.3),
  head: new THREE.BoxGeometry(1.3, 1.3, 1.3),
  leg: new THREE.BoxGeometry(0.75, 2.0, 0.85),
  arm: new THREE.BoxGeometry(0.65, 2.2, 0.7),
  eye: new THREE.BoxGeometry(0.28, 0.22, 0.15),
  gun: new THREE.BoxGeometry(0.35, 0.4, 1.6),
  pickupBox: new THREE.BoxGeometry(1.3, 1.3, 1.3),
  pickupCash: new THREE.BoxGeometry(1.1, 0.55, 0.7),
  particle: new THREE.BoxGeometry(0.36, 0.36, 0.36),
};

export function createEnemyMesh(type) {
  const cfg = ENEMY_TYPES[type];
  const group = new THREE.Group();
  const scale = type === 'loader' ? 1.35 : type === 'runner' ? 0.86 : 1.0;

  const matBody = new THREE.MeshLambertMaterial({ color: cfg.color });
  const matAccent = new THREE.MeshLambertMaterial({ color: cfg.accent });
  const matEye = new THREE.MeshBasicMaterial({ color: cfg.eye });

  const body = new THREE.Mesh(geoCache.body, matBody);
  body.position.y = 3.2;
  group.add(body);

  const head = new THREE.Mesh(geoCache.head, matBody);
  head.position.y = 5.15;
  group.add(head);

  const eyeL = new THREE.Mesh(geoCache.eye, matEye);
  eyeL.position.set(-0.28, 5.2, 0.65);
  group.add(eyeL);
  const eyeR = new THREE.Mesh(geoCache.eye, matEye);
  eyeR.position.set(0.28, 5.2, 0.65);
  group.add(eyeR);

  const legL = new THREE.Mesh(geoCache.leg, matAccent);
  legL.position.set(-0.55, 1.0, 0);
  group.add(legL);
  const legR = new THREE.Mesh(geoCache.leg, matAccent);
  legR.position.set(0.55, 1.0, 0);
  group.add(legR);

  const armL = new THREE.Mesh(geoCache.arm, matAccent);
  armL.position.set(-1.35, 3.2, 0);
  group.add(armL);
  const armR = new THREE.Mesh(geoCache.arm, matAccent);
  armR.position.set(1.35, 3.2, 0);
  group.add(armR);

  if (cfg.ranged) {
    const gun = new THREE.Mesh(geoCache.gun, new THREE.MeshLambertMaterial({ color: 0x1a1d20 }));
    gun.position.set(1.35, 3.0, 0.9);
    group.add(gun);
  }
  if (type === 'loader') {
    // Yellow shoulder guard for heavy silhouette
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.6, 1.6),
      new THREE.MeshLambertMaterial({ color: 0xd9a11e })
    );
    guard.position.set(0, 4.7, 0);
    group.add(guard);
  }

  group.scale.setScalar(scale);

  return {
    group,
    parts: { body, head, legL, legR, armL, armR },
    mats: [matBody, matAccent],
    baseColor: cfg.color,
    baseAccent: cfg.accent,
  };
}

export class EntityManager {
  constructor(scene) {
    this.scene = scene;
    this.enemies = [];
    this.pickups = [];
    this.particles = [];
    this.tracers = [];
    this.hitMeshes = [];
  }

  clear() {
    for (const e of this.enemies) this.scene.remove(e.group);
    for (const p of this.pickups) this.scene.remove(p.mesh);
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    for (const t of this.tracers) this.scene.remove(t.line);
    this.enemies = [];
    this.pickups = [];
    this.particles = [];
    this.tracers = [];
    this.rebuildHitMeshes();
  }

  rebuildHitMeshes() {
    this.hitMeshes = [];
    for (const e of this.enemies) {
      e.group.traverse((obj) => {
        if (obj.isMesh) {
          obj.userData.enemy = e;
          this.hitMeshes.push(obj);
        }
      });
    }
  }

  spawnEnemy(type, x, z, wave) {
    const cfg = ENEMY_TYPES[type];
    const built = createEnemyMesh(type);
    built.group.position.set(x, 0, z);
    this.scene.add(built.group);

    const hpScale = 1 + (wave - 1) * 0.18;
    const speedScale = 1 + Math.min(0.65, (wave - 1) * 0.05);
    const dmgScale = 1 + (wave - 1) * 0.1;

    const enemy = {
      type,
      group: built.group,
      parts: built.parts,
      mats: built.mats,
      baseColor: built.baseColor,
      baseAccent: built.baseAccent,
      pos: built.group.position,
      hp: Math.round(cfg.hp * hpScale),
      maxHp: Math.round(cfg.hp * hpScale),
      speed: cfg.speed * speedScale,
      damage: Math.round(cfg.damage * dmgScale),
      radius: cfg.radius,
      cash: Math.round(cfg.cash * (1 + (wave - 1) * 0.08)),
      attackRange: cfg.attackRange,
      attackCd: cfg.attackCd,
      cooldown: 0.6 + Math.random() * 0.6,
      ranged: cfg.ranged,
      flashTimer: 0,
      phase: Math.random() * Math.PI * 2,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      telegraphTimer: 0,
      vx: 0,
      vz: 0,
    };

    this.enemies.push(enemy);
    this.rebuildHitMeshes();
    return enemy;
  }

  damageEnemy(enemy, amount, hitPos, knockDir) {
    enemy.hp -= amount;
    enemy.flashTimer = 0.09;
    enemy.mats[0].color.setHex(0xffffff);
    enemy.mats[1].color.setHex(0xffffff);
    if (knockDir) {
      enemy.vx += knockDir.x * 11;
      enemy.vz += knockDir.z * 11;
    }
    if (hitPos) this.spawnParticles(hitPos, 0xc92626, 6, 9);
    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
      return true;
    }
    return false;
  }

  killEnemy(enemy) {
    const idx = this.enemies.indexOf(enemy);
    if (idx === -1) return;
    this.spawnParticles(
      new THREE.Vector3(enemy.pos.x, 3.0, enemy.pos.z),
      enemy.baseColor,
      12,
      14
    );
    this.spawnParticles(
      new THREE.Vector3(enemy.pos.x, 3.0, enemy.pos.z),
      0xaa1d1d,
      8,
      11
    );
    this.scene.remove(enemy.group);
    this.enemies.splice(idx, 1);
    this.rebuildHitMeshes();

    // Drops: always cash, sometimes medkit or ammo
    this.spawnPickup('cash', enemy.pos.x, enemy.pos.z, enemy.cash);
    const r = Math.random();
    if (r < 0.14) this.spawnPickup('med', enemy.pos.x + 1.2, enemy.pos.z, 25);
    else if (r < 0.30) this.spawnPickup('ammo', enemy.pos.x - 1.2, enemy.pos.z, 18);
  }

  spawnPickup(kind, x, z, value) {
    const color = kind === 'cash' ? 0x4dff88 : kind === 'med' ? 0xff4c5c : 0xffcc33;
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(
      kind === 'cash' ? geoCache.pickupCash : geoCache.pickupBox,
      mat
    );
    mesh.position.set(x, 1.3, z);
    this.scene.add(mesh);
    this.pickups.push({ kind, value, mesh, age: 0 });
  }

  spawnParticles(origin, color, count, speed) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geoCache.particle, mat);
      m.position.copy(origin);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * speed,
        vy: Math.random() * speed * 0.7 + 2.5,
        vz: (Math.random() - 0.5) * speed,
        life: 0.25 + Math.random() * 0.28,
      });
    }
  }

  spawnTracer(start, end, color = 0xffe49c) {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.065 });
  }

  updateParticlesAndTracers(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 28 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.2, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.scale.setScalar(Math.max(0.2, pt.life * 2.2));
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        tr.line.material.dispose();
        this.tracers.splice(i, 1);
      } else {
        tr.line.material.opacity = tr.life / 0.065;
      }
    }
  }
}
