import * as THREE from 'three';

export const ENEMY_TYPES = {
  shambler: {
    name: 'Shambler',
    hp: 40,
    speed: 9.8,
    damage: 10,
    radius: 1.35,
    height: 5.9,
    cash: 15,
    attackRange: 4.2,
    attackCd: 1.0,
    color: 0x5c7f57,
    accent: 0x263325,
    eye: 0xffd23f,
    ranged: false,
  },
  runner: {
    name: 'Runner',
    hp: 26,
    speed: 18.0,
    damage: 8,
    radius: 1.15,
    height: 4.8,
    cash: 22,
    attackRange: 3.8,
    attackCd: 0.72,
    color: 0xc95a2a,
    accent: 0x3b1d12,
    eye: 0xff3b1f,
    ranged: false,
  },
  gunner: {
    name: 'Gunner',
    hp: 58,
    speed: 7.8,
    damage: 9,
    radius: 1.4,
    height: 6.1,
    cash: 34,
    attackRange: 48,
    attackCd: 1.85,
    color: 0x3e5b7d,
    accent: 0x1a2533,
    eye: 0x45f0ff,
    ranged: true,
  },
  loader: {
    name: 'Loader',
    hp: 165,
    speed: 5.6,
    damage: 20,
    radius: 2.05,
    height: 7.8,
    cash: 68,
    attackRange: 5.4,
    attackCd: 1.45,
    color: 0xa3771f,
    accent: 0x2b2214,
    eye: 0xff2b2b,
    ranged: false,
  },
};

export function pickEnemyType(wave) {
  const r = Math.random();
  if (wave === 1) return r < 0.72 ? 'shambler' : 'runner';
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
  torso: new THREE.BoxGeometry(2.1, 2.5, 1.3),
  pelvis: new THREE.BoxGeometry(1.8, 0.7, 1.1),
  head: new THREE.BoxGeometry(1.3, 1.25, 1.25),
  upperLimb: new THREE.BoxGeometry(0.68, 1.25, 0.7),
  lowerLimb: new THREE.BoxGeometry(0.58, 1.25, 0.62),
  eye: new THREE.BoxGeometry(0.28, 0.2, 0.15),
  gun: new THREE.BoxGeometry(0.32, 0.38, 1.65),
  coin: new THREE.CylinderGeometry(0.72, 0.72, 0.18, 16),
  coinRim: new THREE.TorusGeometry(0.72, 0.09, 6, 16),
  medBox: new THREE.BoxGeometry(1.35, 1.0, 1.1),
  ammoBox: new THREE.BoxGeometry(1.5, 0.95, 0.95),
  particle: new THREE.BoxGeometry(0.34, 0.34, 0.34),
  gib: new THREE.BoxGeometry(0.62, 0.42, 0.55),
  bloodDecal: new THREE.PlaneGeometry(1, 1),
  auraRing: new THREE.RingGeometry(1.45, 2.25, 24),
  auraInner: new THREE.CircleGeometry(1.45, 20),
  hpBg: new THREE.PlaneGeometry(2.6, 0.32),
  hpFill: new THREE.PlaneGeometry(2.44, 0.18),
};

export function createEnemyMesh(type) {
  const cfg = ENEMY_TYPES[type];
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const scale = type === 'loader' ? 1.34 : type === 'runner' ? 0.88 : 1.0;

  const matBody = new THREE.MeshLambertMaterial({ color: cfg.color });
  const matAccent = new THREE.MeshLambertMaterial({ color: cfg.accent });
  const matEye = new THREE.MeshBasicMaterial({ color: cfg.eye });

  // Pelvis -> Torso (articulated waist)
  const pelvis = new THREE.Mesh(geoCache.pelvis, matAccent);
  pelvis.position.y = 2.15;
  bodyPivot.add(pelvis);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 2.45;
  bodyPivot.add(torsoPivot);

  const torso = new THREE.Mesh(geoCache.torso, matBody);
  torso.position.y = 1.25;
  torsoPivot.add(torso);

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.55, 0);
  torsoPivot.add(headPivot);
  const head = new THREE.Mesh(geoCache.head, matBody);
  head.position.y = 0.65;
  headPivot.add(head);

  if (type === 'gunner') {
    // Glowing tactical visor strip
    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.28, 0.2), matEye);
    visor.position.set(0, 0.72, 0.62);
    headPivot.add(visor);
  } else {
    const eyeL = new THREE.Mesh(geoCache.eye, matEye);
    eyeL.position.set(-0.28, 0.68, 0.62);
    headPivot.add(eyeL);
    const eyeR = new THREE.Mesh(geoCache.eye, matEye);
    eyeR.position.set(0.28, 0.68, 0.62);
    headPivot.add(eyeR);
  }

  // Articulated legs (hip -> knee)
  function makeLeg(x) {
    const hip = new THREE.Group();
    hip.position.set(x, 2.0, 0);
    const upper = new THREE.Mesh(geoCache.upperLimb, matAccent);
    upper.position.y = -0.55;
    hip.add(upper);
    const knee = new THREE.Group();
    knee.position.set(0, -1.05, 0);
    const lower = new THREE.Mesh(geoCache.lowerLimb, matBody);
    lower.position.y = -0.45;
    knee.add(lower);
    hip.add(knee);
    bodyPivot.add(hip);
    return { hip, knee };
  }

  // Articulated arms (shoulder -> elbow)
  function makeArm(x) {
    const shoulder = new THREE.Group();
    shoulder.position.set(x, 2.15, 0);
    const upper = new THREE.Mesh(geoCache.upperLimb, matAccent);
    upper.position.y = -0.48;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.set(0, -1.0, 0);
    const lower = new THREE.Mesh(geoCache.lowerLimb, matBody);
    lower.position.y = -0.48;
    elbow.add(lower);
    shoulder.add(elbow);
    torsoPivot.add(shoulder);
    return { shoulder, elbow };
  }

  const legL = makeLeg(-0.56);
  const legR = makeLeg(0.56);
  const armL = makeArm(-1.35);
  const armR = makeArm(1.35);

  // === COOL OUTFITS + DISTINCT AURAS ===
  const auraColors = {
    shambler: 0x4dff6e,
    runner: 0xff621f,
    gunner: 0x26e8ff,
    loader: 0xff2ec7,
  };
  const auraColor = auraColors[type] || 0x4dff6e;

  if (type === 'shambler') {
    // Warehouse hi-vis vest + hard hat + headlamp + tool belt
    const vest = new THREE.Mesh(
      new THREE.BoxGeometry(2.26, 1.85, 1.44),
      new THREE.MeshLambertMaterial({ color: 0x9bff29 })
    );
    vest.position.set(0, 1.3, 0);
    torsoPivot.add(vest);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.22, 1.48),
      new THREE.MeshBasicMaterial({ color: 0xeaffd6 })
    );
    stripe.position.set(0, 0.95, 0);
    torsoPivot.add(stripe);
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.34, 1.24),
      new THREE.MeshLambertMaterial({ color: 0x4a2f18 })
    );
    belt.position.set(0, 0.25, 0);
    torsoPivot.add(belt);
    const hat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.92, 0.55, 8),
      new THREE.MeshLambertMaterial({ color: 0xffd21f })
    );
    hat.position.set(0, 1.35, 0);
    headPivot.add(hat);
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    lamp.position.set(0, 1.25, 0.78);
    headPivot.add(lamp);
  } else if (type === 'runner') {
    // Neon-orange track jacket + hood + spiky shoulder pads + glowing sneakers
    const jacket = new THREE.Mesh(
      new THREE.BoxGeometry(2.22, 2.0, 1.42),
      new THREE.MeshLambertMaterial({ color: 0xff4c1a })
    );
    jacket.position.set(0, 1.35, 0);
    torsoPivot.add(jacket);
    const zip = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 2.02, 1.48),
      new THREE.MeshBasicMaterial({ color: 0xffe042 })
    );
    zip.position.set(0, 1.35, 0);
    torsoPivot.add(zip);
    const hood = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 1.35, 1.48),
      new THREE.MeshLambertMaterial({ color: 0x261229 })
    );
    hood.position.set(0, 0.72, -0.14);
    headPivot.add(hood);
    for (const sx of [-1.25, 1.25]) {
      const pad = new THREE.Mesh(
        new THREE.ConeGeometry(0.48, 0.9, 5),
        new THREE.MeshLambertMaterial({ color: 0xffd21f })
      );
      pad.position.set(sx, 2.38, 0);
      pad.rotation.z = sx > 0 ? -0.5 : 0.5;
      torsoPivot.add(pad);
    }
    const shoeMat = new THREE.MeshBasicMaterial({ color: 0xffea29 });
    const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.98), shoeMat);
    shoeL.position.set(0, -1.0, 0.22);
    legL.knee.add(shoeL);
    const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.98), shoeMat);
    shoeR.position.set(0, -1.0, 0.22);
    legR.knee.add(shoeR);
  } else if (type === 'gunner') {
    // Cobalt riot armor + glowing backpack + ammo bandolier + helmet
    const chest = new THREE.Mesh(
      new THREE.BoxGeometry(2.38, 2.05, 1.56),
      new THREE.MeshLambertMaterial({ color: 0x1e4c8a })
    );
    chest.position.set(0, 1.35, 0);
    torsoPivot.add(chest);
    const bandolier = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 2.6, 1.62),
      new THREE.MeshLambertMaterial({ color: 0xe6a817 })
    );
    bandolier.position.set(0, 1.35, 0);
    bandolier.rotation.z = 0.52;
    torsoPivot.add(bandolier);
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.75, 0.85),
      new THREE.MeshLambertMaterial({ color: 0x182638 })
    );
    pack.position.set(0, 1.45, -1.0);
    torsoPivot.add(pack);
    const packGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.32, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x38f2ff })
    );
    packGlow.position.set(0, 1.85, -1.44);
    torsoPivot.add(packGlow);
    const helm = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.95, 1.5),
      new THREE.MeshLambertMaterial({ color: 0x162b4a })
    );
    helm.position.set(0, 1.0, 0);
    headPivot.add(helm);
    const gun = new THREE.Mesh(geoCache.gun, new THREE.MeshLambertMaterial({ color: 0x16191c }));
    gun.position.set(0, -0.75, 0.72);
    armR.elbow.add(gun);
  } else if (type === 'loader') {
    // Heavy industrial exo-suit + hazard pauldrons + glowing chest reactor + face cage
    const exo = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 2.3, 1.72),
      new THREE.MeshLambertMaterial({ color: 0x2b2133 })
    );
    exo.position.set(0, 1.3, 0);
    torsoPivot.add(exo);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.22, 12),
      new THREE.MeshBasicMaterial({ color: 0xff2ec7 })
    );
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 1.4, 0.88);
    torsoPivot.add(core);
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(3.65, 0.75, 1.72),
      new THREE.MeshLambertMaterial({ color: 0xffc81a })
    );
    guard.position.set(0, 2.32, 0);
    torsoPivot.add(guard);
    const cage = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.34, 0.4),
      new THREE.MeshLambertMaterial({ color: 0x201a24 })
    );
    cage.position.set(0, 0.98, 0.65);
    headPivot.add(cage);
  }

  // Glowing pulsing ground aura ring
  const auraGroup = new THREE.Group();
  auraGroup.position.set(0, 0.08, 0);
  const auraMat = new THREE.MeshBasicMaterial({
    color: auraColor,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraInnerMat = new THREE.MeshBasicMaterial({
    color: auraColor,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraOuter = new THREE.Mesh(geoCache.auraRing, auraMat);
  auraOuter.rotation.x = -Math.PI / 2;
  const auraInner = new THREE.Mesh(geoCache.auraInner, auraInnerMat);
  auraInner.rotation.x = -Math.PI / 2;
  auraGroup.add(auraOuter, auraInner);
  auraGroup.scale.setScalar(type === 'loader' ? 1.45 : type === 'runner' ? 0.9 : 1.05);
  group.add(auraGroup);

  // Mini floating HP bar (shown when damaged)
  const hpGroup = new THREE.Group();
  hpGroup.position.set(0, type === 'loader' ? 9.2 : 7.2, 0);
  const hpBg = new THREE.Mesh(
    geoCache.hpBg,
    new THREE.MeshBasicMaterial({ color: 0x1a0c0c, side: THREE.DoubleSide })
  );
  const hpFill = new THREE.Mesh(
    geoCache.hpFill,
    new THREE.MeshBasicMaterial({ color: 0xff3b3b, side: THREE.DoubleSide })
  );
  hpFill.position.z = 0.02;
  hpGroup.add(hpBg, hpFill);
  hpGroup.visible = false;
  group.add(hpGroup);

  bodyPivot.scale.setScalar(scale);

  return {
    group,
    bodyPivot,
    parts: { torsoPivot, headPivot, legL, legR, armL, armR },
    auraGroup,
    auraBaseScale: type === 'loader' ? 1.45 : type === 'runner' ? 0.9 : 1.05,
    hpGroup,
    hpFill,
    mats: [matBody, matAccent],
    matEye,
    baseColor: cfg.color,
    baseAccent: cfg.accent,
    baseEye: cfg.eye,
  };
}

export class EntityManager {
  constructor(scene, bloodTex) {
    this.scene = scene;
    this.bloodTex = bloodTex;
    this.bloodMat = bloodTex
      ? new THREE.MeshBasicMaterial({
          map: bloodTex,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      : new THREE.MeshBasicMaterial({ color: 0x8a0404 });
    this.enemies = [];
    this.corpses = [];
    this.pickups = [];
    this.particles = [];
    this.gibs = [];
    this.bloodDecals = [];
    this.tracers = [];
    this.hitMeshes = [];
  }

  clear() {
    for (const e of this.enemies) this.scene.remove(e.group);
    for (const c of this.corpses) this.scene.remove(c.group);
    for (const p of this.pickups) this.scene.remove(p.mesh);
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    for (const g of this.gibs) this.scene.remove(g.mesh);
    for (const b of this.bloodDecals) this.scene.remove(b);
    for (const t of this.tracers) this.scene.remove(t.line);
    this.enemies = [];
    this.corpses = [];
    this.pickups = [];
    this.particles = [];
    this.gibs = [];
    this.bloodDecals = [];
    this.tracers = [];
    this.rebuildHitMeshes();
  }

  spawnBloodDecal(x, z, scale = 3.2, wallSide = 0, wallY = 3.5) {
    const m = new THREE.Mesh(geoCache.bloodDecal, this.bloodMat);
    if (wallSide !== 0) {
      // Splatter stuck on left (-1) or right (+1) outer warehouse wall (width 96 ft)
      m.position.set(wallSide * 47.82, wallY, z);
      m.rotation.y = wallSide > 0 ? -Math.PI / 2 : Math.PI / 2;
      m.rotation.z = Math.random() * Math.PI * 2;
      m.scale.set(scale, scale, 1);
    } else {
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = Math.random() * Math.PI * 2;
      m.position.set(x, 0.04 + (this.bloodDecals.length % 10) * 0.002, z);
      m.scale.set(scale, scale, 1);
    }
    this.scene.add(m);
    this.bloodDecals.push(m);
    // Keep capped FIFO pool so memory stays flat forever
    if (this.bloodDecals.length > 260) {
      const old = this.bloodDecals.shift();
      this.scene.remove(old);
    }
  }

  spawnGibs(origin, count = 7) {
    const meatMat = new THREE.MeshLambertMaterial({ color: 0x7d0909 });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x450404 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geoCache.gib, Math.random() > 0.4 ? meatMat : darkMat);
      m.position.copy(origin);
      m.scale.set(
        0.5 + Math.random() * 0.9,
        0.4 + Math.random() * 0.8,
        0.5 + Math.random() * 0.9
      );
      this.scene.add(m);
      this.gibs.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 20,
        vy: 6 + Math.random() * 14,
        vz: (Math.random() - 0.5) * 20,
        rx: (Math.random() - 0.5) * 12,
        ry: (Math.random() - 0.5) * 12,
        life: 6 + Math.random() * 4,
        bounces: 0,
      });
    }
  }

  rebuildHitMeshes() {
    this.hitMeshes = [];
    for (const e of this.enemies) {
      e.bodyPivot.traverse((obj) => {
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
      bodyPivot: built.bodyPivot,
      parts: built.parts,
      auraGroup: built.auraGroup,
      auraBaseScale: built.auraBaseScale,
      hpGroup: built.hpGroup,
      hpFill: built.hpFill,
      mats: built.mats,
      matEye: built.matEye,
      baseColor: built.baseColor,
      baseAccent: built.baseAccent,
      baseEye: built.baseEye,
      pos: built.group.position,
      hp: Math.round(cfg.hp * hpScale),
      maxHp: Math.round(cfg.hp * hpScale),
      speed: cfg.speed * speedScale,
      damage: Math.round(cfg.damage * dmgScale),
      radius: cfg.radius,
      cash: Math.round(cfg.cash * (1 + (wave - 1) * 0.08)),
      attackRange: cfg.attackRange,
      attackCd: cfg.attackCd,
      cooldown: 0.7 + Math.random() * 0.6,
      ranged: cfg.ranged,
      flashTimer: 0,
      attackAnim: 0,
      phase: Math.random() * Math.PI * 2,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      vx: 0,
      vz: 0,
    };

    this.enemies.push(enemy);
    this.rebuildHitMeshes();
    return enemy;
  }

  damageEnemy(enemy, amount, hitPos, knockDir) {
    enemy.hp -= amount;
    enemy.flashTimer = 0.085;
    enemy.mats[0].color.setHex(0xffffff);
    enemy.mats[1].color.setHex(0xffffff);

    // Show mini HP bar
    enemy.hpGroup.visible = true;
    const pct = Math.max(0, enemy.hp / enemy.maxHp);
    enemy.hpFill.scale.x = pct;
    enemy.hpFill.position.x = -(1 - pct) * 1.22;

    if (knockDir) {
      enemy.vx += knockDir.x * 12;
      enemy.vz += knockDir.z * 12;
    }
    if (hitPos) {
      // Heavy crimson blood spray + floor splatter decal
      this.spawnParticles(hitPos, 0xb80808, 12, 16);
      this.spawnParticles(hitPos, 0x5c0202, 6, 11);
      const sx = hitPos.x + (knockDir ? knockDir.x * (2 + Math.random() * 4) : 0);
      const sz = hitPos.z + (knockDir ? knockDir.z * (2 + Math.random() * 4) : 0);
      this.spawnBloodDecal(sx, sz, 2.0 + Math.random() * 2.2);
      // Splatter nearby wall if hit near edges
      if (hitPos.x > 36) this.spawnBloodDecal(47.8, hitPos.z + (Math.random() - 0.5) * 4, 3.6 + Math.random() * 2.4, 1, 2.5 + Math.random() * 6);
      else if (hitPos.x < -36) this.spawnBloodDecal(-47.8, hitPos.z + (Math.random() - 0.5) * 4, 3.6 + Math.random() * 2.4, -1, 2.5 + Math.random() * 6);
    }
    if (enemy.hp <= 0) {
      this.killEnemy(enemy, knockDir);
      return true;
    }
    return false;
  }

  killEnemy(enemy, knockDir) {
    const idx = this.enemies.indexOf(enemy);
    if (idx === -1) return;
    enemy.hpGroup.visible = false;
    enemy.auraGroup.visible = false;
    enemy.mats[0].color.setHex(enemy.baseColor);
    enemy.mats[1].color.setHex(enemy.baseAccent);

    const center = new THREE.Vector3(enemy.pos.x, 3.2, enemy.pos.z);
    this.spawnParticles(center, 0xc40808, 22, 22);
    this.spawnParticles(center, 0x540202, 14, 15);
    this.spawnParticles(center, enemy.baseColor, 8, 14);
    this.spawnGibs(center, enemy.type === 'loader' ? 12 : 7);

    // Big blood pool + splatter ring all around corpse
    this.spawnBloodDecal(enemy.pos.x, enemy.pos.z, enemy.type === 'loader' ? 9.5 : 6.8);
    for (let i = 0; i < 6; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 2.5 + Math.random() * 6.5;
      const bx = enemy.pos.x + Math.cos(ang) * dist;
      const bz = enemy.pos.z + Math.sin(ang) * dist;
      if (bx > 44) this.spawnBloodDecal(47.8, bz, 4.2 + Math.random() * 2.8, 1, 2 + Math.random() * 7);
      else if (bx < -44) this.spawnBloodDecal(-47.8, bz, 4.2 + Math.random() * 2.8, -1, 2 + Math.random() * 7);
      else this.spawnBloodDecal(bx, bz, 2.2 + Math.random() * 2.8);
    }

    // Fall-over ragdoll corpse animation
    this.corpses.push({
      group: enemy.group,
      bodyPivot: enemy.bodyPivot,
      life: 1.6,
      fallAngle: 0,
      dirX: knockDir ? knockDir.x * 4 : 0,
      dirZ: knockDir ? knockDir.z * 4 : 0,
    });

    this.enemies.splice(idx, 1);
    this.rebuildHitMeshes();

    this.spawnPickup('cash', enemy.pos.x, enemy.pos.z, enemy.cash);
    const r = Math.random();
    if (r < 0.14) this.spawnPickup('med', enemy.pos.x + 1.2, enemy.pos.z, 25);
    else if (r < 0.30) this.spawnPickup('ammo', enemy.pos.x - 1.2, enemy.pos.z, 18);
  }

  spawnPickup(kind, x, z, value) {
    let mesh;
    if (kind === 'cash') {
      // Shiny spinning gold coin!
      const g = new THREE.Group();
      const coinMat = new THREE.MeshStandardMaterial({
        color: 0xffd226,
        emissive: 0x805a00,
        metalness: 0.78,
        roughness: 0.22,
      });
      const rimMat = new THREE.MeshBasicMaterial({ color: 0xfff08a });
      const disc = new THREE.Mesh(geoCache.coin, coinMat);
      disc.rotation.x = Math.PI / 2;
      const rim = new THREE.Mesh(geoCache.coinRim, rimMat);
      g.add(disc, rim);
      mesh = g;
    } else if (kind === 'med') {
      // Crisp white medkit with red cross
      const g = new THREE.Group();
      const box = new THREE.Mesh(
        geoCache.medBox,
        new THREE.MeshLambertMaterial({ color: 0xf7fbff })
      );
      const red = new THREE.MeshBasicMaterial({ color: 0xff2942 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 1.14), red);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 1.14), red);
      g.add(box, c1, c2);
      mesh = g;
    } else {
      // Green military ammo tin with yellow band
      const g = new THREE.Group();
      const box = new THREE.Mesh(
        geoCache.ammoBox,
        new THREE.MeshLambertMaterial({ color: 0x267347 })
      );
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(1.54, 0.24, 0.99),
        new THREE.MeshBasicMaterial({ color: 0xffd226 })
      );
      g.add(box, band);
      mesh = g;
    }
    mesh.position.set(x, 1.45, z);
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
        vy: Math.random() * speed * 0.7 + 2.8,
        vz: (Math.random() - 0.5) * speed,
        life: 0.25 + Math.random() * 0.3,
      });
    }
  }

  spawnTracer(start, end, color = 0xffe49c) {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.07 });
  }

  updateCorpses(dt) {
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.scene.remove(c.group);
        this.corpses.splice(i, 1);
        continue;
      }
      c.fallAngle = Math.min(Math.PI / 2, c.fallAngle + dt * 5.2);
      c.bodyPivot.rotation.x = -c.fallAngle;
      c.group.position.x += c.dirX * dt * Math.max(0, c.life - 0.8);
      c.group.position.z += c.dirZ * dt * Math.max(0, c.life - 0.8);
      if (c.life < 0.5) {
        c.group.position.y -= dt * 3.5;
      }
    }
  }

  updateParticlesAndTracers(dt) {
    this.updateCorpses(dt);
    // Tumbling meat gibs that bounce and leave blood decals
    for (let i = this.gibs.length - 1; i >= 0; i--) {
      const g = this.gibs[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.scene.remove(g.mesh);
        this.gibs.splice(i, 1);
        continue;
      }
      g.vy -= 34 * dt;
      g.mesh.position.x += g.vx * dt;
      g.mesh.position.y += g.vy * dt;
      g.mesh.position.z += g.vz * dt;
      g.mesh.rotation.x += g.rx * dt;
      g.mesh.rotation.y += g.ry * dt;
      if (g.mesh.position.y <= 0.25) {
        g.mesh.position.y = 0.25;
        if (g.bounces < 2) {
          this.spawnBloodDecal(g.mesh.position.x, g.mesh.position.z, 1.4 + Math.random() * 1.1);
          g.bounces += 1;
        }
        g.vy = -g.vy * 0.35;
        g.vx *= 0.62;
        g.vz *= 0.62;
        g.rx *= 0.6;
        g.ry *= 0.6;
      }
    }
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
      pt.mesh.scale.setScalar(Math.max(0.2, pt.life * 2.1));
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
        tr.line.material.opacity = tr.life / 0.07;
      }
    }
  }
}
