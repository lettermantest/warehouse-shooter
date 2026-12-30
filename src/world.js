import * as THREE from 'three';
import { createMerchantNPC } from './playerModel.js';

export const CHUNK_SIZE = 48; // ft per infinite X/Z chunk
export const CEILING_HEIGHT = 54; // ft towering atrium
export const HALF_WIDTH = 99999; // Infinite horizontally in all directions!
export const RENDER_RADIUS = 2; // 5x5 chunks around player = 240x240 ft

function hash2D(seed, cx, cz) {
  let h = (seed ^ Math.imul(cx, 374761393) ^ Math.imul(cz, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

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
    this.models = {};
    this.chunks = new Map(); // "cx,cz" -> chunk
    this.seed = 1337;
    this.shopPositions = [];
    this.jumpPads = [];
    this.lastCenterKey = '';

    const floorTex = textures.floor.clone();
    floorTex.needsUpdate = true;
    floorTex.repeat.set(4, 4);

    const ceilTex = textures.ceiling.clone();
    ceilTex.needsUpdate = true;
    ceilTex.repeat.set(4, 4);

    const hazardTex = textures.hazard.clone();
    hazardTex.needsUpdate = true;
    hazardTex.repeat.set(4, 1);

    this.mats = {
      floor: new THREE.MeshLambertMaterial({ map: floorTex }),
      ceiling: new THREE.MeshLambertMaterial({ map: ceilTex }),
      skylightGlass: new THREE.MeshBasicMaterial({
        color: 0xaef0ff,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
      }),
      sunbeam: new THREE.MeshBasicMaterial({
        color: 0xfff8b8,
        transparent: true,
        opacity: 0.085,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      crate: new THREE.MeshLambertMaterial({ map: textures.crate }),
      rack: new THREE.MeshLambertMaterial({ map: textures.rack }),
      hazard: new THREE.MeshLambertMaterial({ map: hazardTex }),
      barrel: new THREE.MeshLambertMaterial({ map: textures.barrel }),
      pillar: new THREE.MeshLambertMaterial({ map: textures.concretePillar }),
      shopSign: new THREE.MeshBasicMaterial({ map: textures.shopSign, side: THREE.DoubleSide }),
      shopCounter: new THREE.MeshLambertMaterial({ map: textures.shopCounter }),
      awningA: new THREE.MeshLambertMaterial({ color: 0x1de89c }),
      awningB: new THREE.MeshLambertMaterial({ color: 0xffffff }),
      shopPad: new THREE.MeshBasicMaterial({
        color: 0x2cff9c,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      }),
      jumpPad: new THREE.MeshBasicMaterial({ color: 0x38f2ff }),
      jumpRim: new THREE.MeshLambertMaterial({ color: 0xffd21f }),
      beam: new THREE.MeshLambertMaterial({ color: 0xffc629 }),
      catwalk: new THREE.MeshLambertMaterial({ color: 0x2a86b5 }),
      aoMat: new THREE.MeshBasicMaterial({
        map: textures.aoShadow,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      lampOn: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      vine: new THREE.MeshLambertMaterial({ color: 0x2ce862 }),
      vineDark: new THREE.MeshLambertMaterial({ color: 0x1aa84c }),
      leaf: new THREE.MeshLambertMaterial({ color: 0x45f26e, side: THREE.DoubleSide }),
      leafTeal: new THREE.MeshLambertMaterial({ color: 0x20e0a8, side: THREE.DoubleSide }),
      flower: new THREE.MeshBasicMaterial({ color: 0xff5ec4 }),
      mold: new THREE.MeshBasicMaterial({
        map: textures.mold,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      slime: new THREE.MeshBasicMaterial({
        map: textures.slime,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      slimeDrip: new THREE.MeshLambertMaterial({
        color: 0x9bff29,
        emissive: 0x428f0a,
      }),
      shroomStem: new THREE.MeshLambertMaterial({ color: 0xfef0d0 }),
      shroomCaps: [
        new THREE.MeshLambertMaterial({ color: 0xff42bc, emissive: 0x5c0a3e }),
        new THREE.MeshLambertMaterial({ color: 0x42f5ff, emissive: 0x0a4a5c }),
        new THREE.MeshLambertMaterial({ color: 0xff941a, emissive: 0x5c2a06 }),
        new THREE.MeshLambertMaterial({ color: 0xa6ff33, emissive: 0x2e5c08 }),
      ],
      wormBody: [
        new THREE.MeshStandardMaterial({ color: 0xff62a0, roughness: 0.35 }),
        new THREE.MeshStandardMaterial({ color: 0xc26bff, roughness: 0.35 }),
        new THREE.MeshStandardMaterial({ color: 0xff9e3d, roughness: 0.35 }),
      ],
      wormRing: new THREE.MeshBasicMaterial({ color: 0xffe875 }),
      wormEye: new THREE.MeshBasicMaterial({ color: 0x111111 }),
      bottleMats: [
        new THREE.MeshBasicMaterial({ color: 0xff4081 }),
        new THREE.MeshBasicMaterial({ color: 0x40f0ff }),
        new THREE.MeshBasicMaterial({ color: 0xffe033 }),
      ],
    };

    this.geos = {
      floor: new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE),
      ceilStrip: new THREE.PlaneGeometry(CHUNK_SIZE, 8),
      skyGlass: new THREE.PlaneGeometry(CHUNK_SIZE - 8, CHUNK_SIZE - 16),
      sunbeam: new THREE.CylinderGeometry(10, 19, CEILING_HEIGHT, 12, 1, true),
      beam: new THREE.BoxGeometry(CHUNK_SIZE, 2.2, 1.8),
      lamp: new THREE.BoxGeometry(9.5, 0.55, 1.8),
      pillar: new THREE.BoxGeometry(3.4, CEILING_HEIGHT, 3.4),
      crateSm: new THREE.BoxGeometry(3.8, 3.8, 3.8),
      crateLg: new THREE.BoxGeometry(5.6, 5.6, 5.6),
      rackPost: new THREE.BoxGeometry(0.95, 28, 0.95),
      rackShelf: new THREE.BoxGeometry(12, 0.75, 4.4),
      barrel: new THREE.CylinderGeometry(1.3, 1.3, 3.6, 12),
      shopCounter: new THREE.BoxGeometry(12.5, 4.0, 3.6),
      shopKiosk: new THREE.BoxGeometry(3.0, 10, 2.6),
      shopSign: new THREE.PlaneGeometry(14, 3.5),
      shopPad: new THREE.PlaneGeometry(14, 8),
      awningStripe: new THREE.BoxGeometry(2.1, 0.65, 5.8),
      bottle: new THREE.CylinderGeometry(0.28, 0.28, 1.05, 7),
      decal: new THREE.PlaneGeometry(1, 1),
      vineSeg: new THREE.CylinderGeometry(0.32, 0.16, 1, 6),
      leaf: new THREE.ConeGeometry(1.75, 4.5, 4),
      flower: new THREE.DodecahedronGeometry(0.65, 0),
      shroomStem: new THREE.CylinderGeometry(0.26, 0.45, 1.7, 8),
      shroomCap: new THREE.ConeGeometry(1.4, 1.1, 10),
      slimeDrip: new THREE.ConeGeometry(0.55, 4.5, 8),
      wormSeg: new THREE.SphereGeometry(0.52, 10, 8),
      wormRing: new THREE.TorusGeometry(0.46, 0.08, 6, 12),
      wormEye: new THREE.SphereGeometry(0.14, 6, 6),
      wormAntenna: new THREE.CylinderGeometry(0.05, 0.05, 0.75, 5),
      mezzDeck: new THREE.BoxGeometry(18, 1.0, 18),
      mezzRail: new THREE.BoxGeometry(18, 2.6, 0.45),
      jumpBase: new THREE.CylinderGeometry(3.2, 3.6, 0.55, 14),
      jumpCore: new THREE.CylinderGeometry(2.3, 2.3, 0.62, 14),
    };
  }

  setModels(models) {
    this.models = models || {};
  }

  _addAO(group, x, z, size) {
    const ao = new THREE.Mesh(this.geos.decal, this.mats.aoMat);
    ao.rotation.x = -Math.PI / 2;
    ao.position.set(x, 0.02, z);
    ao.scale.set(size, size, 1);
    group.add(ao);
  }

  reset(seed = Math.floor(Math.random() * 99999)) {
    for (const ch of this.chunks.values()) this.scene.remove(ch.group);
    this.chunks.clear();
    this.shopPositions = [];
    this.jumpPads = [];
    this.seed = seed;
    this.lastCenterKey = '';
    this.update(0, 0);
  }

  update(playerX, playerZ = 0) {
    // Support legacy single-arg call update(playerZ)
    if (arguments.length === 1) {
      playerZ = playerX;
      playerX = 0;
    }
    const ccx = Math.round(playerX / CHUNK_SIZE);
    const ccz = Math.round(playerZ / CHUNK_SIZE);
    const centerKey = `${ccx},${ccz}`;
    if (centerKey === this.lastCenterKey) return;
    this.lastCenterKey = centerKey;

    const needed = new Set();
    for (let dx = -RENDER_RADIUS; dx <= RENDER_RADIUS; dx++) {
      for (let dz = -RENDER_RADIUS; dz <= RENDER_RADIUS; dz++) {
        const cx = ccx + dx;
        const cz = ccz + dz;
        const key = `${cx},${cz}`;
        needed.add(key);
        if (!this.chunks.has(key)) {
          const ch = this._buildChunk(cx, cz);
          this.chunks.set(key, ch);
          this.scene.add(ch.group);
        }
      }
    }

    for (const [key, ch] of this.chunks.entries()) {
      if (!needed.has(key)) {
        this.scene.remove(ch.group);
        this.chunks.delete(key);
      }
    }

    this.shopPositions = [];
    this.jumpPads = [];
    for (const ch of this.chunks.values()) {
      if (ch.shopPos) this.shopPositions.push(ch.shopPos);
      for (const jp of ch.jumpPads) this.jumpPads.push(jp);
    }
  }

  updateOrganicAnimations(time) {
    for (const ch of this.chunks.values()) {
      // Detailed squirming worms (real Blender GLB or procedural fallback)
      for (const w of ch.worms) {
        if (w.glb) {
          const travel = Math.sin(time * w.speed + w.phase) * w.range;
          const dirX = Math.cos(w.angle);
          const dirZ = Math.sin(w.angle);
          w.glb.position.set(w.cx + dirX * travel, 0.05, w.cz + dirZ * travel);
          w.glb.rotation.y = Math.atan2(dirX, dirZ) + Math.sin(time * 4.5 + w.phase) * 0.22;
          w.glb.scale.y = w.baseScale * (1 + Math.sin(time * 6.0 + w.phase) * 0.08);
          continue;
        }
        const travel = Math.sin(time * w.speed + w.phase) * w.range;
        const dirX = Math.cos(w.angle);
        const dirZ = Math.sin(w.angle);
        const perpX = -dirZ;
        const perpZ = dirX;
        for (let s = 0; s < w.segs.length; s++) {
          const lag = s * 0.55;
          const wiggle = Math.sin(time * 5.8 + w.phase - lag) * 0.6;
          const lift = Math.max(0, Math.sin(time * 5.8 + w.phase - lag * 1.15)) * 0.28;
          const offset = travel - s * 0.72;
          const seg = w.segs[s];
          seg.position.set(
            w.cx + dirX * offset + perpX * wiggle,
            0.42 + lift,
            w.cz + dirZ * offset + perpZ * wiggle
          );
          seg.rotation.y = Math.atan2(dirX, dirZ) + Math.cos(time * 5.8 + w.phase - lag) * 0.35;
        }
      }
      // Swaying hanging vines
      for (const v of ch.vines) {
        v.mesh.rotation.z = Math.sin(time * 0.85 + v.phase) * 0.08;
        v.mesh.rotation.x = Math.cos(time * 0.65 + v.phase) * 0.05;
      }
      // Pulsing slime drips
      for (const d of ch.slimeDrips) {
        d.mesh.scale.y = d.baseScale + Math.sin(time * 2.4 + d.phase) * 0.16;
      }
      // Friendly waving merchant NPCs
      for (const m of ch.merchants) {
        if (m.glb) {
          m.glb.position.y = Math.sin(time * 2.2) * 0.08;
          m.glb.rotation.y = Math.sin(time * 1.1) * 0.16;
          continue;
        }
        m.armR.rotation.z = 2.35 + Math.sin(time * 4.5) * 0.38;
        m.head.rotation.y = Math.sin(time * 1.4) * 0.22;
      }
    }
  }

  getRearWallZ() {
    return 1e9; // Open infinite world — no sliding rear wall trapping you!
  }

  getNextShopDistance(playerZ, playerX = 0) {
    const nearest = this.getNearestShop({ x: playerX, z: playerZ });
    if (!nearest) return 96;
    return Math.max(0, Math.ceil(nearest.dist));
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

  getCollidersNear(z, radius = 45, x = 0) {
    const out = [];
    for (const ch of this.chunks.values()) {
      if (
        Math.abs(ch.zCenter - z) > radius + CHUNK_SIZE ||
        Math.abs(ch.xCenter - x) > radius + CHUNK_SIZE
      ) {
        continue;
      }
      for (const c of ch.colliders) out.push(c);
    }
    return out;
  }

  isBlocked(x, z, pad = 2.2) {
    for (const col of this.getCollidersNear(z, 26, x)) {
      if (x > col.minX - pad && x < col.maxX + pad && z > col.minZ - pad && z < col.maxZ + pad) {
        return true;
      }
    }
    return false;
  }

  getRayTargets() {
    const out = [];
    for (const ch of this.chunks.values()) {
      for (const t of ch.rayTargets) out.push(t);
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
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    rayTargets.push(m);
    if (y === 0) {
      this._addBoxCollider(colliders, x, z, size / 2, size / 2);
      this._addAO(group, x, z, size * 1.85);
    }
  }

  _addBarrel(group, colliders, rayTargets, x, z) {
    const m = new THREE.Mesh(this.geos.barrel, this.mats.barrel);
    m.position.set(x, 1.8, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    rayTargets.push(m);
    this._addBoxCollider(colliders, x, z, 1.3, 1.3);
    this._addAO(group, x, z, 4.4);
  }

  _addRack(group, colliders, rayTargets, x, z, rand) {
    for (const [px, pz] of [[-5.6, -1.8], [5.6, -1.8], [-5.6, 1.8], [5.6, 1.8]]) {
      const p = new THREE.Mesh(this.geos.rackPost, this.mats.rack);
      p.position.set(x + px, 14, z + pz);
      group.add(p);
      rayTargets.push(p);
    }
    for (const sy of [5.8, 12.2, 18.8, 25.4]) {
      const s = new THREE.Mesh(this.geos.rackShelf, this.mats.rack);
      s.position.set(x, sy, z);
      group.add(s);
      rayTargets.push(s);
    }
    if (rand() > 0.2) this._addCrate(group, colliders, rayTargets, x - 2.8, z, false, 0);
    if (rand() > 0.25) this._addCrate(group, colliders, rayTargets, x + 2.8, z, false, 0);
    if (rand() > 0.3) this._addCrate(group, colliders, rayTargets, x - 2.6, z, false, 6.2);
    if (rand() > 0.3) this._addCrate(group, colliders, rayTargets, x + 2.6, z, false, 12.6);
    if (rand() > 0.35) this._addCrate(group, colliders, rayTargets, x, z, true, 19.2);
    this._addBoxCollider(colliders, x, z, 6.0, 2.2);
  }

  _addPillar(group, colliders, rayTargets, x, z) {
    const p = new THREE.Mesh(this.geos.pillar, this.mats.pillar);
    p.position.set(x, CEILING_HEIGHT / 2, z);
    group.add(p);
    rayTargets.push(p);
    this._addBoxCollider(colliders, x, z, 1.7, 1.7);
  }

  _addPlantCluster(group, x, z, scale = 1, rand) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const leaves = 6 + Math.floor(rand() * 4);
    for (let i = 0; i < leaves; i++) {
      const leaf = new THREE.Mesh(
        this.geos.leaf,
        rand() > 0.38 ? this.mats.leaf : this.mats.leafTeal
      );
      const ang = (i / leaves) * Math.PI * 2 + rand() * 0.4;
      leaf.position.set(Math.cos(ang) * 0.85 * scale, 1.9 * scale, Math.sin(ang) * 0.85 * scale);
      leaf.rotation.z = Math.cos(ang) * 0.7;
      leaf.rotation.x = -Math.sin(ang) * 0.7;
      leaf.scale.set(scale * (0.75 + rand() * 0.45), scale * (0.9 + rand() * 0.7), scale * 0.38);
      g.add(leaf);
    }
    if (rand() > 0.35) {
      const bloom = new THREE.Mesh(this.geos.flower, this.mats.flower);
      bloom.position.set(0, 3.3 * scale, 0);
      bloom.scale.setScalar(scale * 0.9);
      g.add(bloom);
    }
    group.add(g);
  }

  _addMushroomCluster(group, x, z, rand) {
    const count = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const capMat = this.mats.shroomCaps[Math.floor(rand() * this.mats.shroomCaps.length)];
      const s = 0.7 + rand() * 1.15;
      const mx = x + (rand() - 0.5) * 3.6;
      const mz = z + (rand() - 0.5) * 3.6;
      const stem = new THREE.Mesh(this.geos.shroomStem, this.mats.shroomStem);
      stem.position.set(mx, 0.85 * s, mz);
      stem.scale.setScalar(s);
      group.add(stem);
      const cap = new THREE.Mesh(this.geos.shroomCap, capMat);
      cap.position.set(mx, 1.8 * s, mz);
      cap.scale.setScalar(s);
      group.add(cap);
    }
  }

  _addWorm(worms, group, cx, cz, rand) {
    if (this.models.worm) {
      const glb = this.models.worm.clone(true);
      const baseScale = 2.0 + rand() * 0.9;
      glb.scale.setScalar(baseScale);
      glb.position.set(cx, 0.05, cz);
      group.add(glb);
      this._addAO(group, cx, cz, 4.5);
      worms.push({
        glb,
        baseScale,
        cx,
        cz,
        angle: rand() * Math.PI * 2,
        speed: 0.45 + rand() * 0.55,
        range: 4 + rand() * 5,
        phase: rand() * Math.PI * 2,
      });
      return;
    }
    const bodyMat = this.mats.wormBody[Math.floor(rand() * this.mats.wormBody.length)];
    const segCount = 8;
    const segs = [];
    for (let i = 0; i < segCount; i++) {
      const segGroup = new THREE.Group();
      const taper = 1 - Math.abs(i - 2.5) / 7.5;
      const sphere = new THREE.Mesh(this.geos.wormSeg, bodyMat);
      sphere.scale.set(taper * 1.1, taper * 0.9, taper * 1.15);
      segGroup.add(sphere);

      if (i > 0 && i < segCount - 1) {
        const ring = new THREE.Mesh(this.geos.wormRing, this.mats.wormRing);
        ring.scale.setScalar(taper * 0.95);
        segGroup.add(ring);
      }
      if (i === 0) {
        // Cute/creepy eyes + antennae on worm head
        for (const sx of [-0.22, 0.22]) {
          const eye = new THREE.Mesh(this.geos.wormEye, this.mats.wormEye);
          eye.position.set(sx, 0.22, 0.45);
          segGroup.add(eye);
          const ant = new THREE.Mesh(this.geos.wormAntenna, this.mats.wormRing);
          ant.position.set(sx * 1.2, 0.62, 0.22);
          ant.rotation.z = sx > 0 ? -0.3 : 0.3;
          segGroup.add(ant);
        }
      }
      segGroup.position.set(cx, 0.42, cz);
      group.add(segGroup);
      segs.push(segGroup);
    }
    worms.push({
      cx,
      cz,
      segs,
      angle: rand() * Math.PI * 2,
      speed: 0.45 + rand() * 0.55,
      range: 4 + rand() * 5,
      phase: rand() * Math.PI * 2,
    });
  }

  _buildChunk(cx, cz) {
    const group = new THREE.Group();
    const colliders = [];
    const rayTargets = [];
    const lights = [];
    const worms = [];
    const vines = [];
    const slimeDrips = [];
    const merchants = [];
    const jumpPads = [];

    const xCenter = cx * CHUNK_SIZE;
    const zCenter = cz * CHUNK_SIZE;
    const isShop = cx % 2 === 0 && cz % 2 === 0 && !(cx === 0 && cz === 0);
    const isOrigin = cx === 0 && cz === 0;
    const rand = mulberry32(hash2D(this.seed, cx, cz));

    // Bright painted floor
    const floor = new THREE.Mesh(this.geos.floor, this.mats.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(xCenter, 0, zCenter);
    group.add(floor);
    rayTargets.push(floor);

    // Towering ceiling frame with HUGE glass sunroof/skylight!
    for (const sz of [-CHUNK_SIZE / 2 + 4, CHUNK_SIZE / 2 - 4]) {
      const strip = new THREE.Mesh(this.geos.ceilStrip, this.mats.ceiling);
      strip.rotation.x = Math.PI / 2;
      strip.position.set(xCenter, CEILING_HEIGHT, zCenter + sz);
      group.add(strip);
    }
    const skylight = new THREE.Mesh(this.geos.skyGlass, this.mats.skylightGlass);
    skylight.rotation.x = Math.PI / 2;
    skylight.position.set(xCenter, CEILING_HEIGHT, zCenter);
    group.add(skylight);

    // Golden sunbeam shaft pouring down through sunroof
    if ((cx + cz) % 2 === 0 || isShop || isOrigin) {
      const sun = new THREE.Mesh(this.geos.sunbeam, this.mats.sunbeam);
      sun.position.set(xCenter, CEILING_HEIGHT / 2, zCenter);
      group.add(sun);
    }

    // Sunny yellow ceiling girder
    const beam = new THREE.Mesh(this.geos.beam, this.mats.beam);
    beam.position.set(xCenter, CEILING_HEIGHT - 1.2, zCenter - CHUNK_SIZE / 2 + 2);
    group.add(beam);

    // Hanging bright lamp fixture
    const lamp = new THREE.Mesh(this.geos.lamp, this.mats.lampOn);
    lamp.position.set(xCenter, CEILING_HEIGHT - 2.4, zCenter - CHUNK_SIZE / 2 + 2);
    group.add(lamp);

    if (isShop || isOrigin || (Math.abs(cx + cz) % 2 === 0)) {
      const pl = new THREE.PointLight(
        isShop ? 0x6bffc4 : 0xfff8e8,
        isShop ? 4.2 : 3.2,
        125,
        0.9
      );
      pl.position.set(xCenter, CEILING_HEIGHT - 5, zCenter);
      group.add(pl);
      lights.push({ light: pl, flickerSeed: rand() * 100, isShop });
    }

    // Corner structural pillar
    if (!isOrigin) {
      this._addPillar(group, colliders, rayTargets, xCenter - CHUNK_SIZE / 2 + 2, zCenter - CHUNK_SIZE / 2 + 2);
    }

    // Hanging vines & glowing slime drips
    for (let i = 0; i < 2; i++) {
      const vx = xCenter + (rand() - 0.5) * (CHUNK_SIZE - 10);
      const vz = zCenter + (rand() - 0.5) * (CHUNK_SIZE - 10);
      const len = 10 + rand() * 20;
      const vine = new THREE.Mesh(this.geos.vineSeg, rand() > 0.4 ? this.mats.vine : this.mats.vineDark);
      vine.position.set(vx, CEILING_HEIGHT - len / 2, vz);
      vine.scale.set(1.2, len, 1.2);
      group.add(vine);
      vines.push({ mesh: vine, phase: rand() * Math.PI * 2 });
    }

    if (rand() > 0.35) {
      const drip = new THREE.Mesh(this.geos.slimeDrip, this.mats.slimeDrip);
      drip.rotation.x = Math.PI;
      drip.position.set(xCenter + (rand() - 0.5) * 26, CEILING_HEIGHT - 2.4, zCenter + (rand() - 0.5) * 26);
      const bs = 0.8 + rand() * 1.1;
      drip.scale.set(1.2, bs, 1.2);
      group.add(drip);
      slimeDrips.push({ mesh: drip, baseScale: bs, phase: rand() * Math.PI * 2 });
    }

    // Mold & lime slime decals
    for (let i = 0; i < 2; i++) {
      const mx = xCenter + (rand() - 0.5) * (CHUNK_SIZE - 12);
      const mz = zCenter + (rand() - 0.5) * (CHUNK_SIZE - 12);
      const m = new THREE.Mesh(this.geos.decal, rand() > 0.45 ? this.mats.slime : this.mats.mold);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rand() * Math.PI * 2;
      const sz = 6 + rand() * 8;
      m.position.set(mx, 0.035, mz);
      m.scale.set(sz, sz, 1);
      group.add(m);
    }

    // Plants, glowing mushrooms & detailed worms
    this._addPlantCluster(group, xCenter + (rand() - 0.5) * 32, zCenter + (rand() - 0.5) * 32, 0.9 + rand() * 0.9, rand);
    if (rand() > 0.3) {
      this._addMushroomCluster(group, xCenter + (rand() - 0.5) * 30, zCenter + (rand() - 0.5) * 30, rand);
    }
    this._addWorm(worms, group, xCenter + (rand() - 0.5) * 26, zCenter + (rand() - 0.5) * 26, rand);

    let shopPos = null;

    if (isShop) {
      // Vibrant Merchant Stall with striped awning + waving NPC!
      const sx = xCenter;
      const sz = zCenter;
      const counter = new THREE.Mesh(this.geos.shopCounter, this.mats.shopCounter);
      counter.position.set(sx, 2.0, sz);
      group.add(counter);
      rayTargets.push(counter);
      this._addBoxCollider(colliders, sx, sz, 6.25, 1.8);

      // Striped awning above stall
      for (let i = -3; i <= 3; i++) {
        const stripe = new THREE.Mesh(
          this.geos.awningStripe,
          Math.abs(i) % 2 === 0 ? this.mats.awningA : this.mats.awningB
        );
        stripe.position.set(sx + i * 2.1, 10.6, sz + 0.6);
        stripe.rotation.x = 0.28;
        group.add(stripe);
      }

      // Glowing bottles on counter
      for (let i = -2; i <= 2; i += 2) {
        const bottle = new THREE.Mesh(this.geos.bottle, this.mats.bottleMats[(i + 2) % 3]);
        bottle.position.set(sx + i * 1.8, 4.52, sz + 0.5);
        group.add(bottle);
      }

      // Friendly Merchant NPC waving behind counter! (real Blender GLB if loaded)
      if (this.models.merchant) {
        const glb = this.models.merchant.clone(true);
        glb.scale.setScalar(3.2);
        glb.position.set(sx, 0, sz - 3.6);
        group.add(glb);
        this._addAO(group, sx, sz - 3.6, 5.8);
        merchants.push({ glb });
      } else {
        const merchant = createMerchantNPC();
        merchant.group.position.set(sx, 0, sz - 3.6);
        group.add(merchant.group);
        merchants.push(merchant);
      }

      // High neon shop sign beacon
      const beacon = new THREE.Mesh(this.geos.shopSign, this.mats.shopSign);
      beacon.position.set(sx, 14.5, sz);
      group.add(beacon);

      const pad = new THREE.Mesh(this.geos.shopPad, this.mats.shopPad);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(sx, 0.06, sz + 5.8);
      group.add(pad);

      shopPos = new THREE.Vector3(sx, 2.0, sz + 5.6);
    } else if (!isOrigin) {
      const arch = Math.floor(rand() * 4);
      if (arch === 0) {
        this._addRack(group, colliders, rayTargets, xCenter - 12, zCenter, rand);
        this._addCrate(group, colliders, rayTargets, xCenter + 12, zCenter + 8, true);
        this._addBarrel(group, colliders, rayTargets, xCenter + 8, zCenter - 10);
      } else if (arch === 1) {
        // Elevated sky-mezzanine deck + glowing jump pad!
        const deck = new THREE.Mesh(this.geos.mezzDeck, this.mats.catwalk);
        deck.position.set(xCenter, 22, zCenter);
        group.add(deck);
        const rail = new THREE.Mesh(this.geos.mezzRail, this.mats.beam);
        rail.position.set(xCenter, 23.6, zCenter + 8.7);
        group.add(rail);
        // Jump pad below
        const jBase = new THREE.Mesh(this.geos.jumpBase, this.mats.jumpRim);
        jBase.position.set(xCenter, 0.28, zCenter + 14);
        group.add(jBase);
        const jCore = new THREE.Mesh(this.geos.jumpCore, this.mats.jumpPad);
        jCore.position.set(xCenter, 0.34, zCenter + 14);
        group.add(jCore);
        jumpPads.push({ x: xCenter, z: zCenter + 14, radius: 3.4 });

        this._addCrate(group, colliders, rayTargets, xCenter - 12, zCenter - 8, true);
        this._addBarrel(group, colliders, rayTargets, xCenter + 12, zCenter - 6);
      } else if (arch === 2) {
        this._addCrate(group, colliders, rayTargets, xCenter - 10, zCenter - 6, true);
        this._addCrate(group, colliders, rayTargets, xCenter + 10, zCenter + 6, true);
        this._addBarrel(group, colliders, rayTargets, xCenter, zCenter);
      } else {
        this._addRack(group, colliders, rayTargets, xCenter + 10, zCenter - 8, rand);
        this._addBarrel(group, colliders, rayTargets, xCenter - 12, zCenter + 10);
        this._addCrate(group, colliders, rayTargets, xCenter - 12, zCenter + 4, false);
      }
    } else {
      // Bright inviting spawn plaza with plants, mushrooms, and worm nearby
      this._addPlantCluster(group, -16, -12, 1.45, rand);
      this._addPlantCluster(group, 16, -10, 1.35, rand);
      this._addMushroomCluster(group, 12, -16, rand);
      this._addCrate(group, colliders, rayTargets, -18, 12, true);
    }

    return { group, colliders, rayTargets, shopPos, lights, worms, vines, slimeDrips, merchants, jumpPads, xCenter, zCenter };
  }
}
