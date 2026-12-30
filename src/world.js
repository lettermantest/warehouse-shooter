import * as THREE from 'three';

export const WAREHOUSE_WIDTH = 96; // ft (-48..+48) — huge horizontal space
export const HALF_WIDTH = WAREHOUSE_WIDTH / 2;
export const CEILING_HEIGHT = 46; // ft — towering cavernous ceiling
export const BAY_DEPTH = 32; // ft -> 3 bays = 96 ft (~100 ft)
export const SHOP_EVERY_BAYS = 3;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class WarehouseWorld {
  constructor(scene, textures) {
    this.scene = scene;
    this.tex = textures;
    this.bays = new Map();
    this.seed = 1337;
    this.minBay = -1;
    this.maxBayAhead = 9;
    this.keepBehind = 2;
    this.shopPositions = [];

    const floorTex = textures.floor.clone();
    floorTex.needsUpdate = true;
    floorTex.repeat.set(14, 5);

    const wallTex = textures.wall.clone();
    wallTex.needsUpdate = true;
    wallTex.repeat.set(3, 2);

    const ceilTex = textures.ceiling.clone();
    ceilTex.needsUpdate = true;
    ceilTex.repeat.set(12, 4);

    const hazardTex = textures.hazard.clone();
    hazardTex.needsUpdate = true;
    hazardTex.repeat.set(6, 1);

    this.mats = {
      floor: new THREE.MeshLambertMaterial({ map: floorTex }),
      wall: new THREE.MeshLambertMaterial({ map: wallTex }),
      ceiling: new THREE.MeshLambertMaterial({ map: ceilTex }),
      crate: new THREE.MeshLambertMaterial({ map: textures.crate }),
      rack: new THREE.MeshLambertMaterial({ map: textures.rack }),
      hazard: new THREE.MeshLambertMaterial({ map: hazardTex }),
      barrel: new THREE.MeshLambertMaterial({ map: textures.barrel }),
      pillar: new THREE.MeshLambertMaterial({ map: textures.concretePillar }),
      shopSign: new THREE.MeshBasicMaterial({ map: textures.shopSign }),
      shopCounter: new THREE.MeshLambertMaterial({ map: textures.shopCounter }),
      lampOn: new THREE.MeshBasicMaterial({ color: 0xfffce8 }),
      lampShop: new THREE.MeshBasicMaterial({ color: 0x4dffaa }),
      shopPad: new THREE.MeshBasicMaterial({
        color: 0x2cff9c,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
      }),
      beam: new THREE.MeshLambertMaterial({ color: 0xffb829 }), // sunny industrial yellow
      catwalk: new THREE.MeshLambertMaterial({ color: 0x2d5e7a }),
      vine: new THREE.MeshLambertMaterial({ color: 0x2cd45c }),
      vineDark: new THREE.MeshLambertMaterial({ color: 0x189c45 }),
      leaf: new THREE.MeshLambertMaterial({ color: 0x40e864, side: THREE.DoubleSide }),
      leafTeal: new THREE.MeshLambertMaterial({ color: 0x1ed99b, side: THREE.DoubleSide }),
      mold: new THREE.MeshBasicMaterial({
        map: textures.mold,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      slime: new THREE.MeshBasicMaterial({
        map: textures.slime,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      slimeDrip: new THREE.MeshLambertMaterial({
        color: 0x8cff26,
        emissive: 0x397a08,
      }),
      shroomStem: new THREE.MeshLambertMaterial({ color: 0xf7e8c8 }),
      shroomCaps: [
        new THREE.MeshLambertMaterial({ color: 0xff40b4, emissive: 0x4d0630 }),
        new THREE.MeshLambertMaterial({ color: 0x48f5ff, emissive: 0x063f4d }),
        new THREE.MeshLambertMaterial({ color: 0xff8c1a, emissive: 0x4d2004 }),
        new THREE.MeshLambertMaterial({ color: 0x9cff38, emissive: 0x244d06 }),
      ],
      wormBody: [
        new THREE.MeshLambertMaterial({ color: 0xff6b9d }),
        new THREE.MeshLambertMaterial({ color: 0xc26bff }),
        new THREE.MeshLambertMaterial({ color: 0xff944d }),
      ],
    };

    this.geos = {
      floor: new THREE.PlaneGeometry(WAREHOUSE_WIDTH, BAY_DEPTH),
      wall: new THREE.PlaneGeometry(BAY_DEPTH, CEILING_HEIGHT),
      ceiling: new THREE.PlaneGeometry(WAREHOUSE_WIDTH, BAY_DEPTH),
      hazardLine: new THREE.PlaneGeometry(1.4, BAY_DEPTH),
      beam: new THREE.BoxGeometry(WAREHOUSE_WIDTH, 2.2, 1.8),
      catwalkDeck: new THREE.BoxGeometry(9.5, 0.8, BAY_DEPTH),
      catwalkRail: new THREE.BoxGeometry(0.4, 3.2, BAY_DEPTH),
      lamp: new THREE.BoxGeometry(10.5, 0.6, 2.0),
      pillar: new THREE.BoxGeometry(3.2, CEILING_HEIGHT, 3.2),
      crateSm: new THREE.BoxGeometry(3.8, 3.8, 3.8),
      crateLg: new THREE.BoxGeometry(5.6, 5.6, 5.6),
      rackPost: new THREE.BoxGeometry(0.9, 24, 0.9),
      rackShelf: new THREE.BoxGeometry(12, 0.7, 4.2),
      barrel: new THREE.CylinderGeometry(1.3, 1.3, 3.6, 12),
      shopCounter: new THREE.BoxGeometry(12, 4.0, 3.6),
      shopKiosk: new THREE.BoxGeometry(3.0, 9.5, 2.6),
      shopSign: new THREE.PlaneGeometry(14, 3.5),
      shopPad: new THREE.PlaneGeometry(14, 8),
      backWall: new THREE.PlaneGeometry(WAREHOUSE_WIDTH, CEILING_HEIGHT),
      decal: new THREE.PlaneGeometry(1, 1),
      vineSeg: new THREE.CylinderGeometry(0.28, 0.16, 1, 6),
      leaf: new THREE.ConeGeometry(1.6, 4.2, 4),
      shroomStem: new THREE.CylinderGeometry(0.25, 0.42, 1.6, 7),
      shroomCap: new THREE.ConeGeometry(1.3, 1.0, 8),
      slimeDrip: new THREE.ConeGeometry(0.55, 4.5, 7),
      wormSeg: new THREE.SphereGeometry(0.46, 8, 6),
    };

    this.backBulkhead = new THREE.Mesh(this.geos.backWall, this.mats.wall);
    this.backBulkhead.position.set(0, CEILING_HEIGHT / 2, BAY_DEPTH * 0.5);
    scene.add(this.backBulkhead);
  }

  reset(seed = Math.floor(Math.random() * 99999)) {
    for (const bay of this.bays.values()) this.scene.remove(bay.group);
    this.bays.clear();
    this.shopPositions = [];
    this.seed = seed;
    this.minBay = -1;
    this.update(0);
  }

  update(playerZ) {
    const currentBay = Math.max(0, Math.floor(-playerZ / BAY_DEPTH));
    const newMin = Math.max(-1, currentBay - this.keepBehind);
    const maxBay = currentBay + this.maxBayAhead;

    if (newMin > this.minBay) this.minBay = newMin;

    const rearZ = -(this.minBay * BAY_DEPTH) + BAY_DEPTH * 0.5;
    this.backBulkhead.position.z = rearZ;

    for (const [idx, bay] of this.bays.entries()) {
      if (idx < this.minBay) {
        this.scene.remove(bay.group);
        this.bays.delete(idx);
      }
    }

    for (let idx = this.minBay; idx <= maxBay; idx++) {
      if (!this.bays.has(idx)) {
        const bay = this._buildBay(idx);
        this.bays.set(idx, bay);
        this.scene.add(bay.group);
      }
    }

    this.shopPositions = [];
    for (const bay of this.bays.values()) {
      if (bay.shopPos) this.shopPositions.push(bay.shopPos);
    }
  }

  updateOrganicAnimations(time) {
    for (const bay of this.bays.values()) {
      // Squirming crawling worms
      for (const w of bay.worms) {
        const travel = Math.sin(time * w.speed + w.phase) * w.range;
        const baseDirX = Math.cos(w.angle);
        const baseDirZ = Math.sin(w.angle);
        const perpX = -baseDirZ;
        const perpZ = baseDirX;
        for (let s = 0; s < w.segs.length; s++) {
          const lag = s * 0.55;
          const wiggle = Math.sin(time * 5.2 + w.phase - lag) * 0.55;
          const hop = Math.max(0, Math.sin(time * 5.2 + w.phase - lag * 1.1)) * 0.22;
          const offset = travel - s * 0.68;
          w.segs[s].position.set(
            w.cx + baseDirX * offset + perpX * wiggle,
            0.35 + hop,
            w.cz + baseDirZ * offset + perpZ * wiggle
          );
        }
      }
      // Gentle swaying hanging vines
      for (const v of bay.vines) {
        v.mesh.rotation.z = Math.sin(time * 0.8 + v.phase) * 0.08;
        v.mesh.rotation.x = Math.cos(time * 0.6 + v.phase) * 0.05;
      }
      // Pulsing slime drips
      for (const d of bay.slimeDrips) {
        d.mesh.scale.y = d.baseScale + Math.sin(time * 2.2 + d.phase) * 0.16;
      }
    }
  }

  getRearWallZ() {
    return this.backBulkhead.position.z;
  }

  getNextShopDistance(playerZ) {
    const distFt = Math.max(0, -playerZ);
    const interval = BAY_DEPTH * SHOP_EVERY_BAYS;
    const rem = interval - (distFt % interval);
    return rem === interval ? 0 : Math.ceil(rem);
  }

  getNearestShop(pos) {
    let best = null;
    let bestD = Infinity;
    for (const sp of this.shopPositions) {
      const d = Math.hypot(pos.x - sp.x, pos.z - sp.z);
      if (d < bestD) {
        bestD = d;
        best = { pos: sp, dist: d };
      }
    }
    return best;
  }

  getCollidersNear(z, radius = 45) {
    const out = [];
    for (const bay of this.bays.values()) {
      if (bay.zCenter > z + radius + BAY_DEPTH || bay.zCenter < z - radius - BAY_DEPTH) continue;
      for (const c of bay.colliders) out.push(c);
    }
    return out;
  }

  isBlocked(x, z, pad = 2.0) {
    if (x < -HALF_WIDTH + pad || x > HALF_WIDTH - pad) return true;
    for (const col of this.getCollidersNear(z, 20)) {
      if (x > col.minX - pad && x < col.maxX + pad && z > col.minZ - pad && z < col.maxZ + pad) {
        return true;
      }
    }
    return false;
  }

  getRayTargets() {
    const out = [];
    for (const bay of this.bays.values()) {
      for (const t of bay.rayTargets) out.push(t);
    }
    return out;
  }

  _addBoxCollider(colliders, x, z, halfW, halfD) {
    colliders.push({
      minX: x - halfW,
      maxX: x + halfW,
      minZ: z - halfD,
      maxZ: z + halfD,
    });
  }

  _addCrate(group, colliders, rayTargets, x, z, large = false, y = 0) {
    const size = large ? 5.6 : 3.8;
    const m = new THREE.Mesh(large ? this.geos.crateLg : this.geos.crateSm, this.mats.crate);
    m.position.set(x, y + size / 2, z);
    group.add(m);
    rayTargets.push(m);
    if (y === 0) this._addBoxCollider(colliders, x, z, size / 2, size / 2);
  }

  _addBarrel(group, colliders, rayTargets, x, z) {
    const m = new THREE.Mesh(this.geos.barrel, this.mats.barrel);
    m.position.set(x, 1.8, z);
    group.add(m);
    rayTargets.push(m);
    this._addBoxCollider(colliders, x, z, 1.3, 1.3);
  }

  _addRack(group, colliders, rayTargets, x, z, rand) {
    const posts = [
      [-5.6, -1.8],
      [5.6, -1.8],
      [-5.6, 1.8],
      [5.6, 1.8],
    ];
    for (const [px, pz] of posts) {
      const p = new THREE.Mesh(this.geos.rackPost, this.mats.rack);
      p.position.set(x + px, 12, z + pz);
      group.add(p);
      rayTargets.push(p);
    }
    for (const sy of [5.5, 11.5, 17.5, 23.0]) {
      const s = new THREE.Mesh(this.geos.rackShelf, this.mats.rack);
      s.position.set(x, sy, z);
      group.add(s);
      rayTargets.push(s);
    }
    if (rand() > 0.2) this._addCrate(group, colliders, rayTargets, x - 2.8, z, false, 0);
    if (rand() > 0.25) this._addCrate(group, colliders, rayTargets, x + 2.8, z, false, 0);
    if (rand() > 0.3) this._addCrate(group, colliders, rayTargets, x - 2.6, z, false, 5.85);
    if (rand() > 0.3) this._addCrate(group, colliders, rayTargets, x + 2.6, z, false, 11.85);
    if (rand() > 0.4) this._addCrate(group, colliders, rayTargets, x, z, true, 17.85);

    this._addBoxCollider(colliders, x, z, 6.0, 2.1);
  }

  _addPillar(group, colliders, rayTargets, x, z) {
    const p = new THREE.Mesh(this.geos.pillar, this.mats.pillar);
    p.position.set(x, CEILING_HEIGHT / 2, z);
    group.add(p);
    rayTargets.push(p);
    this._addBoxCollider(colliders, x, z, 1.6, 1.6);
  }

  _addPlantCluster(group, x, z, scale = 1, rand) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const leaves = 5 + Math.floor(rand() * 4);
    for (let i = 0; i < leaves; i++) {
      const leaf = new THREE.Mesh(
        this.geos.leaf,
        rand() > 0.4 ? this.mats.leaf : this.mats.leafTeal
      );
      const ang = (i / leaves) * Math.PI * 2 + rand() * 0.4;
      leaf.position.set(Math.cos(ang) * 0.8 * scale, 1.8 * scale, Math.sin(ang) * 0.8 * scale);
      leaf.rotation.z = Math.cos(ang) * 0.65;
      leaf.rotation.x = -Math.sin(ang) * 0.65;
      leaf.scale.set(scale * (0.7 + rand() * 0.5), scale * (0.8 + rand() * 0.7), scale * 0.35);
      g.add(leaf);
    }
    group.add(g);
  }

  _addMushroomCluster(group, x, z, rand) {
    const count = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const capMat = this.mats.shroomCaps[Math.floor(rand() * this.mats.shroomCaps.length)];
      const s = 0.65 + rand() * 1.1;
      const mx = x + (rand() - 0.5) * 3.4;
      const mz = z + (rand() - 0.5) * 3.4;
      const stem = new THREE.Mesh(this.geos.shroomStem, this.mats.shroomStem);
      stem.position.set(mx, 0.8 * s, mz);
      stem.scale.setScalar(s);
      group.add(stem);
      const cap = new THREE.Mesh(this.geos.shroomCap, capMat);
      cap.position.set(mx, 1.7 * s, mz);
      cap.scale.setScalar(s);
      group.add(cap);
    }
  }

  _addWorm(worms, group, cx, cz, rand) {
    const mat = this.mats.wormBody[Math.floor(rand() * this.mats.wormBody.length)];
    const segCount = 7;
    const segs = [];
    for (let i = 0; i < segCount; i++) {
      const m = new THREE.Mesh(this.geos.wormSeg, mat);
      const taper = 1 - Math.abs(i - 2.5) / 6.5;
      m.scale.set(taper * 1.05, taper * 0.85, taper * 1.05);
      m.position.set(cx, 0.35, cz);
      group.add(m);
      segs.push(m);
    }
    worms.push({
      cx,
      cz,
      segs,
      angle: rand() * Math.PI * 2,
      speed: 0.4 + rand() * 0.5,
      range: 3.5 + rand() * 4.5,
      phase: rand() * Math.PI * 2,
    });
  }

  _buildBay(idx) {
    const group = new THREE.Group();
    const colliders = [];
    const rayTargets = [];
    const lights = [];
    const worms = [];
    const vines = [];
    const slimeDrips = [];
    const zCenter = -idx * BAY_DEPTH;
    const isShop = idx > 0 && idx % SHOP_EVERY_BAYS === 0;
    const rand = mulberry32((this.seed ^ (idx * 2654435761)) >>> 0);

    // Massive shell: floor, ceiling, left/right walls
    const floor = new THREE.Mesh(this.geos.floor, this.mats.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, zCenter);
    group.add(floor);
    rayTargets.push(floor);

    const ceil = new THREE.Mesh(this.geos.ceiling, this.mats.ceiling);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, CEILING_HEIGHT, zCenter);
    group.add(ceil);

    const leftWall = new THREE.Mesh(this.geos.wall, this.mats.wall);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-HALF_WIDTH, CEILING_HEIGHT / 2, zCenter);
    group.add(leftWall);
    rayTargets.push(leftWall);

    const rightWall = new THREE.Mesh(this.geos.wall, this.mats.wall);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(HALF_WIDTH, CEILING_HEIGHT / 2, zCenter);
    group.add(rightWall);
    rayTargets.push(rightWall);

    // Hazard aisle stripes marking main lane
    for (const sx of [-18, 18]) {
      const strip = new THREE.Mesh(this.geos.hazardLine, this.mats.hazard);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(sx, 0.03, zCenter);
      group.add(strip);
    }

    // High yellow roof girder + overhead lighting
    const beam = new THREE.Mesh(this.geos.beam, this.mats.beam);
    beam.position.set(0, CEILING_HEIGHT - 1.2, zCenter);
    group.add(beam);

    // Upper side catwalks for vertical scale
    for (const side of [-1, 1]) {
      const deck = new THREE.Mesh(this.geos.catwalkDeck, this.mats.catwalk);
      deck.position.set(side * (HALF_WIDTH - 4.75), 24, zCenter);
      group.add(deck);
      const rail = new THREE.Mesh(this.geos.catwalkRail, this.mats.beam);
      rail.position.set(side * (HALF_WIDTH - 9.3), 25.8, zCenter);
      group.add(rail);
    }

    // Overhead bright twin fixtures
    for (const lx of [-18, 18]) {
      const lamp = new THREE.Mesh(
        this.geos.lamp,
        isShop ? this.mats.lampShop : this.mats.lampOn
      );
      lamp.position.set(lx, CEILING_HEIGHT - 2.6, zCenter);
      group.add(lamp);
    }

    if (idx % 2 === 0 || isShop) {
      const pl = new THREE.PointLight(
        isShop ? 0x6bffbe : 0xfff8e6,
        isShop ? 4.8 : 3.8,
        isShop ? 120 : 115,
        0.95
      );
      pl.position.set(0, CEILING_HEIGHT - 4.5, zCenter);
      group.add(pl);
      lights.push({ light: pl, flickerSeed: rand() * 100, isShop });
    }

    // Overgrown hanging vines from the high ceiling & catwalks
    const vineCount = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < vineCount; i++) {
      const vx = (rand() - 0.5) * (WAREHOUSE_WIDTH - 10);
      const vz = zCenter + (rand() - 0.5) * (BAY_DEPTH - 4);
      const len = 10 + rand() * 18;
      const vine = new THREE.Mesh(
        this.geos.vineSeg,
        rand() > 0.4 ? this.mats.vine : this.mats.vineDark
      );
      vine.position.set(vx, CEILING_HEIGHT - len / 2, vz);
      vine.scale.set(1.2, len, 1.2);
      group.add(vine);
      vines.push({ mesh: vine, phase: rand() * Math.PI * 2 });
    }

    // Dripping neon slime stalactites from catwalks/ceiling
    for (let i = 0; i < 2; i++) {
      const dx = (rand() - 0.5) * (WAREHOUSE_WIDTH - 14);
      const dz = zCenter + (rand() - 0.5) * (BAY_DEPTH - 6);
      const drip = new THREE.Mesh(this.geos.slimeDrip, this.mats.slimeDrip);
      drip.rotation.x = Math.PI;
      drip.position.set(dx, CEILING_HEIGHT - 2.4, dz);
      const bs = 0.8 + rand() * 1.1;
      drip.scale.set(1.2, bs, 1.2);
      group.add(drip);
      slimeDrips.push({ mesh: drip, baseScale: bs, phase: rand() * Math.PI * 2 });
    }

    // Mold & glossy lime slime puddles on the floor
    for (let i = 0; i < 3; i++) {
      const mx = (rand() - 0.5) * (WAREHOUSE_WIDTH - 14);
      const mz = zCenter + (rand() - 0.5) * (BAY_DEPTH - 6);
      const isSlime = rand() > 0.48;
      const m = new THREE.Mesh(this.geos.decal, isSlime ? this.mats.slime : this.mats.mold);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rand() * Math.PI * 2;
      const sz = 5.5 + rand() * 8.5;
      m.position.set(mx, 0.035, mz);
      m.scale.set(sz, sz, 1);
      group.add(m);
    }

    // Wall mold patches creeping up the corrugated teal walls
    for (let i = 0; i < 2; i++) {
      const side = rand() > 0.5 ? 1 : -1;
      const mz = zCenter + (rand() - 0.5) * (BAY_DEPTH - 8);
      const my = 4 + rand() * 16;
      const m = new THREE.Mesh(this.geos.decal, this.mats.mold);
      m.position.set(side * (HALF_WIDTH - 0.12), my, mz);
      m.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      const sz = 7 + rand() * 9;
      m.scale.set(sz, sz, 1);
      group.add(m);
    }

    // Lush plants, glowing toadstool mushrooms, and squirming worms
    for (let i = 0; i < 2; i++) {
      const px = (rand() > 0.5 ? 1 : -1) * (16 + rand() * 26);
      const pz = zCenter + (rand() - 0.5) * (BAY_DEPTH - 8);
      this._addPlantCluster(group, px, pz, 0.85 + rand() * 1.1, rand);
    }
    if (rand() > 0.25) {
      const fx = (rand() > 0.5 ? 1 : -1) * (14 + rand() * 28);
      const fz = zCenter + (rand() - 0.5) * (BAY_DEPTH - 8);
      this._addMushroomCluster(group, fx, fz, rand);
    }
    const wormCount = idx === 0 ? 2 : 1 + Math.floor(rand() * 2);
    for (let i = 0; i < wormCount; i++) {
      const wx = (rand() - 0.5) * (WAREHOUSE_WIDTH - 22);
      const wz = zCenter + (rand() - 0.5) * (BAY_DEPTH - 8);
      this._addWorm(worms, group, wx, wz, rand);
    }

    let shopPos = null;

    if (isShop) {
      const side = rand() > 0.5 ? 1 : -1;
      const sx = side * 24;
      const counter = new THREE.Mesh(this.geos.shopCounter, this.mats.shopCounter);
      counter.position.set(sx, 2.0, zCenter);
      group.add(counter);
      rayTargets.push(counter);
      this._addBoxCollider(colliders, sx, zCenter, 6.0, 1.8);

      const kiosk = new THREE.Mesh(this.geos.shopKiosk, this.mats.shopCounter);
      kiosk.position.set(sx + side * 6.5, 4.75, zCenter - 6);
      group.add(kiosk);
      this._addBoxCollider(colliders, sx + side * 6.5, zCenter - 6, 1.5, 1.3);

      const sign = new THREE.Mesh(this.geos.shopSign, this.mats.shopSign);
      sign.position.set(sx, 11.2, zCenter + 1.4);
      sign.rotation.y = side > 0 ? -0.3 : 0.3;
      group.add(sign);

      // Giant center beacon hanging high
      const beacon = new THREE.Mesh(this.geos.shopSign, this.mats.shopSign);
      beacon.position.set(0, 21.5, zCenter);
      beacon.scale.setScalar(1.35);
      group.add(beacon);

      const pad = new THREE.Mesh(this.geos.shopPad, this.mats.shopPad);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(sx, 0.06, zCenter + 6.0);
      group.add(pad);

      this._addCrate(group, colliders, rayTargets, -side * 24, zCenter - 4, true);
      this._addBarrel(group, colliders, rayTargets, -side * 19, zCenter - 1);

      shopPos = new THREE.Vector3(sx, 2.0, zCenter + 5.8);
    } else if (idx > 0) {
      const arch = Math.floor(rand() * 4);
      if (arch === 0) {
        // Towering pallet racks flanking wide central arena
        this._addRack(group, colliders, rayTargets, -28, zCenter, rand);
        this._addRack(group, colliders, rayTargets, 28, zCenter, rand);
        this._addBarrel(group, colliders, rayTargets, (rand() - 0.5) * 18, zCenter - 5);
        this._addCrate(group, colliders, rayTargets, (rand() - 0.5) * 14, zCenter + 6, false);
      } else if (arch === 1) {
        // Central cargo island + pillars
        this._addCrate(group, colliders, rayTargets, 0, zCenter, true);
        this._addCrate(group, colliders, rayTargets, 5.2, zCenter + 2, false);
        this._addPillar(group, colliders, rayTargets, -26, zCenter);
        this._addPillar(group, colliders, rayTargets, 26, zCenter);
        this._addBarrel(group, colliders, rayTargets, -18, zCenter - 6);
        this._addBarrel(group, colliders, rayTargets, 18, zCenter + 6);
      } else if (arch === 2) {
        // Staggered cargo maze with tall rack
        this._addCrate(group, colliders, rayTargets, -16, zCenter - 5, true);
        this._addCrate(group, colliders, rayTargets, 16, zCenter + 5, true);
        this._addRack(group, colliders, rayTargets, 30, zCenter - 7, rand);
        this._addRack(group, colliders, rayTargets, -30, zCenter + 7, rand);
      } else {
        // Cathedral pillar hall
        this._addPillar(group, colliders, rayTargets, -22, zCenter - 6);
        this._addPillar(group, colliders, rayTargets, 22, zCenter - 6);
        this._addCrate(group, colliders, rayTargets, -34, zCenter + 6, true);
        this._addCrate(group, colliders, rayTargets, 34, zCenter + 6, true);
        this._addBarrel(group, colliders, rayTargets, -6, zCenter + 5);
        this._addBarrel(group, colliders, rayTargets, 6, zCenter - 8);
      }
    } else if (idx === 0) {
      // Wide dramatic opening bay showing scale, plants & worms right away
      this._addCrate(group, colliders, rayTargets, -28, zCenter - 4, true);
      this._addCrate(group, colliders, rayTargets, 28, zCenter + 2, true);
      this._addBarrel(group, colliders, rayTargets, -22, zCenter + 4);
      this._addPlantCluster(group, -22, zCenter - 6, 1.5, rand);
      this._addPlantCluster(group, 22, zCenter - 8, 1.4, rand);
      this._addMushroomCluster(group, 14, zCenter - 6, rand);
    }

    return { group, colliders, rayTargets, shopPos, lights, worms, vines, slimeDrips, zCenter, idx };
  }
}
