import * as THREE from 'three';

export const WAREHOUSE_WIDTH = 48; // ft (-24..+24)
export const HALF_WIDTH = WAREHOUSE_WIDTH / 2;
export const CEILING_HEIGHT = 22; // ft
export const BAY_DEPTH = 25; // ft -> 4 bays = 100 ft exact
export const SHOP_EVERY_BAYS = 4; // shop bay every 100 ft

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
    this.bays = new Map(); // index -> { group, colliders, rayTargets, shopPos, lights, zStart, zEnd }
    this.seed = 1337;
    this.minBay = -1;
    this.maxBayAhead = 8;
    this.keepBehind = 2;
    this.shopPositions = []; // active shop world positions

    // Shared materials (flat low-poly PS2 vibe)
    const floorTex = textures.floor.clone();
    floorTex.needsUpdate = true;
    floorTex.repeat.set(8, 4);

    const wallTex = textures.wall.clone();
    wallTex.needsUpdate = true;
    wallTex.repeat.set(4, 2);

    const ceilTex = textures.ceiling.clone();
    ceilTex.needsUpdate = true;
    ceilTex.repeat.set(6, 3);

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
      lampOn: new THREE.MeshBasicMaterial({ color: 0xdff5d8 }),
      lampShop: new THREE.MeshBasicMaterial({ color: 0x4bff8c }),
      shopPad: new THREE.MeshBasicMaterial({
        color: 0x2cff7a,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      }),
      beam: new THREE.MeshLambertMaterial({ color: 0x2e3438 }),
    };

    // Reusable geometries
    this.geos = {
      floor: new THREE.PlaneGeometry(WAREHOUSE_WIDTH, BAY_DEPTH),
      wall: new THREE.PlaneGeometry(BAY_DEPTH, CEILING_HEIGHT),
      ceiling: new THREE.PlaneGeometry(WAREHOUSE_WIDTH, BAY_DEPTH),
      hazardLine: new THREE.PlaneGeometry(0.9, BAY_DEPTH),
      beam: new THREE.BoxGeometry(WAREHOUSE_WIDTH, 1.2, 1.0),
      lamp: new THREE.BoxGeometry(6.5, 0.35, 1.1),
      pillar: new THREE.BoxGeometry(2.2, CEILING_HEIGHT, 2.2),
      crateSm: new THREE.BoxGeometry(3.2, 3.2, 3.2),
      crateLg: new THREE.BoxGeometry(4.6, 4.6, 4.6),
      rackPost: new THREE.BoxGeometry(0.7, 13, 0.7),
      rackShelf: new THREE.BoxGeometry(10, 0.5, 3.6),
      barrel: new THREE.CylinderGeometry(1.15, 1.15, 3.3, 8),
      shopCounter: new THREE.BoxGeometry(10, 3.6, 3.2),
      shopKiosk: new THREE.BoxGeometry(2.4, 7.5, 2.2),
      shopSign: new THREE.PlaneGeometry(11, 2.75),
      shopPad: new THREE.PlaneGeometry(11, 6.5),
      backWall: new THREE.PlaneGeometry(WAREHOUSE_WIDTH, CEILING_HEIGHT),
    };

    // Moving rear bulkhead so player can't walk into empty void
    this.backBulkhead = new THREE.Mesh(this.geos.backWall, this.mats.wall);
    this.backBulkhead.position.set(0, CEILING_HEIGHT / 2, BAY_DEPTH * 0.5);
    scene.add(this.backBulkhead);
  }

  reset(seed = Math.floor(Math.random() * 99999)) {
    for (const bay of this.bays.values()) {
      this.scene.remove(bay.group);
    }
    this.bays.clear();
    this.shopPositions = [];
    this.seed = seed;
    this.minBay = -1;
    this.update(0);
  }

  update(playerZ) {
    // Player moves toward -Z
    const currentBay = Math.max(0, Math.floor(-playerZ / BAY_DEPTH));
    const newMin = Math.max(-1, currentBay - this.keepBehind);
    const maxBay = currentBay + this.maxBayAhead;

    if (newMin > this.minBay) this.minBay = newMin;

    // Position sliding rear wall
    const rearZ = -(this.minBay * BAY_DEPTH) + BAY_DEPTH * 0.5;
    this.backBulkhead.position.z = rearZ;

    // Remove old bays
    for (const [idx, bay] of this.bays.entries()) {
      if (idx < this.minBay) {
        this.scene.remove(bay.group);
        this.bays.delete(idx);
      }
    }

    // Spawn needed bays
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
      const dx = pos.x - sp.x;
      const dz = pos.z - sp.z;
      const d = Math.hypot(dx, dz);
      if (d < bestD) {
        bestD = d;
        best = { pos: sp, dist: d };
      }
    }
    return best;
  }

  getCollidersNear(z, radius = 35) {
    const out = [];
    for (const bay of this.bays.values()) {
      if (bay.zCenter > z + radius + BAY_DEPTH || bay.zCenter < z - radius - BAY_DEPTH) continue;
      for (const c of bay.colliders) out.push(c);
    }
    return out;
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
    const size = large ? 4.6 : 3.2;
    const m = new THREE.Mesh(large ? this.geos.crateLg : this.geos.crateSm, this.mats.crate);
    m.position.set(x, y + size / 2, z);
    group.add(m);
    rayTargets.push(m);
    if (y === 0) this._addBoxCollider(colliders, x, z, size / 2, size / 2);
  }

  _addBarrel(group, colliders, rayTargets, x, z) {
    const m = new THREE.Mesh(this.geos.barrel, this.mats.barrel);
    m.position.set(x, 1.65, z);
    group.add(m);
    rayTargets.push(m);
    this._addBoxCollider(colliders, x, z, 1.15, 1.15);
  }

  _addRack(group, colliders, rayTargets, x, z, rand) {
    const posts = [
      [-4.6, -1.5],
      [4.6, -1.5],
      [-4.6, 1.5],
      [4.6, 1.5],
    ];
    for (const [px, pz] of posts) {
      const p = new THREE.Mesh(this.geos.rackPost, this.mats.rack);
      p.position.set(x + px, 6.5, z + pz);
      group.add(p);
      rayTargets.push(p);
    }
    for (const sy of [4.2, 8.6, 12.6]) {
      const s = new THREE.Mesh(this.geos.rackShelf, this.mats.rack);
      s.position.set(x, sy, z);
      group.add(s);
      rayTargets.push(s);
    }
    // Lower crates that block movement
    if (rand() > 0.2) this._addCrate(group, colliders, rayTargets, x - 2.3, z, false, 0);
    if (rand() > 0.25) this._addCrate(group, colliders, rayTargets, x + 2.3, z, false, 0);
    // Upper visual crates
    if (rand() > 0.3) this._addCrate(group, colliders, rayTargets, x - 2.1, z, false, 4.45);
    if (rand() > 0.35) this._addCrate(group, colliders, rayTargets, x + 2.2, z, false, 8.85);

    this._addBoxCollider(colliders, x, z, 5.0, 1.85);
  }

  _addPillar(group, colliders, rayTargets, x, z) {
    const p = new THREE.Mesh(this.geos.pillar, this.mats.pillar);
    p.position.set(x, CEILING_HEIGHT / 2, z);
    group.add(p);
    rayTargets.push(p);
    this._addBoxCollider(colliders, x, z, 1.1, 1.1);
  }

  _buildBay(idx) {
    const group = new THREE.Group();
    const colliders = [];
    const rayTargets = [];
    const lights = [];
    const zCenter = -idx * BAY_DEPTH;
    const isShop = idx > 0 && idx % SHOP_EVERY_BAYS === 0;
    const rand = mulberry32((this.seed ^ (idx * 2654435761)) >>> 0);

    // Shell: floor, ceiling, left/right walls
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

    // Hazard aisle stripes
    for (const sx of [-11, 11]) {
      const strip = new THREE.Mesh(this.geos.hazardLine, this.mats.hazard);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(sx, 0.03, zCenter);
      group.add(strip);
    }

    // Roof girder + overhead fluorescent fixture
    const beam = new THREE.Mesh(this.geos.beam, this.mats.beam);
    beam.position.set(0, CEILING_HEIGHT - 0.6, zCenter);
    group.add(beam);

    const lamp = new THREE.Mesh(
      this.geos.lamp,
      isShop ? this.mats.lampShop : this.mats.lampOn
    );
    lamp.position.set(0, CEILING_HEIGHT - 1.35, zCenter);
    group.add(lamp);

    if (idx % 2 === 0 || isShop) {
      const pl = new THREE.PointLight(
        isShop ? 0x5effa0 : 0xfff4de,
        isShop ? 4.2 : 3.4,
        isShop ? 82 : 76,
        1.1
      );
      pl.position.set(0, CEILING_HEIGHT - 2.6, zCenter);
      group.add(pl);
      lights.push({ light: pl, mesh: lamp, flickerSeed: rand() * 100, isShop });
    }

    let shopPos = null;

    if (isShop) {
      // Dedicated lit Shop Bay every 100 ft
      const side = rand() > 0.5 ? 1 : -1;
      const sx = side * 14.5;
      const counter = new THREE.Mesh(this.geos.shopCounter, this.mats.shopCounter);
      counter.position.set(sx, 1.8, zCenter);
      group.add(counter);
      rayTargets.push(counter);
      this._addBoxCollider(colliders, sx, zCenter, 5.0, 1.6);

      const kiosk = new THREE.Mesh(this.geos.shopKiosk, this.mats.shopCounter);
      kiosk.position.set(sx + side * 4.5, 3.75, zCenter - 5.5);
      group.add(kiosk);
      this._addBoxCollider(colliders, sx + side * 4.5, zCenter - 5.5, 1.2, 1.1);

      const sign = new THREE.Mesh(this.geos.shopSign, this.mats.shopSign);
      sign.position.set(sx, 9.2, zCenter + 1.2);
      sign.rotation.y = side > 0 ? -0.32 : 0.32;
      group.add(sign);

      // High center beacon visible down the aisle
      const beacon = new THREE.Mesh(this.geos.shopSign, this.mats.shopSign);
      beacon.position.set(0, 13.5, zCenter);
      group.add(beacon);

      const pad = new THREE.Mesh(this.geos.shopPad, this.mats.shopPad);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(sx, 0.06, zCenter + 5.0);
      group.add(pad);

      // Opposite cover crate
      this._addCrate(group, colliders, rayTargets, -side * 15, zCenter - 3, true);
      this._addBarrel(group, colliders, rayTargets, -side * 11, zCenter - 1);

      shopPos = new THREE.Vector3(sx, 1.8, zCenter + 4.8);
    } else if (idx > 0) {
      // Seeded warehouse bay layouts
      const arch = Math.floor(rand() * 4);
      if (arch === 0) {
        // Twin pallet racks flanking main aisle
        this._addRack(group, colliders, rayTargets, -16, zCenter, rand);
        this._addRack(group, colliders, rayTargets, 16, zCenter, rand);
        if (rand() > 0.4) {
          this._addBarrel(group, colliders, rayTargets, (rand() - 0.5) * 10, zCenter - 4);
        }
      } else if (arch === 1) {
        // Central crate cover + flank barrels
        this._addCrate(group, colliders, rayTargets, 0, zCenter, true);
        this._addCrate(group, colliders, rayTargets, 4.0, zCenter + 1.5, false);
        this._addBarrel(group, colliders, rayTargets, -13, zCenter - 5);
        this._addBarrel(group, colliders, rayTargets, 13, zCenter + 5);
        this._addPillar(group, colliders, rayTargets, -18, zCenter);
        this._addPillar(group, colliders, rayTargets, 18, zCenter);
      } else if (arch === 2) {
        // Staggered cargo cover
        this._addCrate(group, colliders, rayTargets, -11, zCenter - 4, true);
        this._addCrate(group, colliders, rayTargets, 10, zCenter + 4, true);
        this._addCrate(group, colliders, rayTargets, -7, zCenter - 4, false, 0);
        this._addRack(group, colliders, rayTargets, 17, zCenter - 6, rand);
      } else {
        // Open pillar bay with scattered drums/crates
        this._addPillar(group, colliders, rayTargets, -12, zCenter - 6);
        this._addPillar(group, colliders, rayTargets, 12, zCenter - 6);
        this._addCrate(group, colliders, rayTargets, -17, zCenter + 5, false);
        this._addCrate(group, colliders, rayTargets, 17, zCenter + 5, false);
        this._addBarrel(group, colliders, rayTargets, -3, zCenter + 4);
        this._addBarrel(group, colliders, rayTargets, 3, zCenter - 7);
      }
    } else if (idx === 0) {
      // Clear starting bay with light side props
      this._addCrate(group, colliders, rayTargets, -17, zCenter - 2, true);
      this._addCrate(group, colliders, rayTargets, 17, zCenter + 2, false);
      this._addBarrel(group, colliders, rayTargets, -13, zCenter + 3);
    }

    return { group, colliders, rayTargets, shopPos, lights, zCenter, idx };
  }
}
