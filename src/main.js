import * as THREE from 'three';
import { createTextures } from './textures.js';
import { SoundFX } from './audio.js';
import { WarehouseWorld, HALF_WIDTH } from './world.js';
import { EntityManager, pickEnemyType } from './entities.js';
import {
  WEAPON_DEFS,
  createWeaponState,
  getEffectiveWeapon,
  buildViewmodel,
  getShopItems,
} from './weapons.js';

// Low-res PS2 internal framebuffer
const PIXEL_W = 480;
const PIXEL_H = 270;

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(1);
renderer.setSize(PIXEL_W, PIXEL_H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f1312);
scene.fog = new THREE.FogExp2(0x101614, 0.0115);

const camera = new THREE.PerspectiveCamera(72, PIXEL_W / PIXEL_H, 0.15, 240);
scene.add(camera);

// Warehouse ambient + hemisphere light for murky PS2 look
const hemi = new THREE.HemisphereLight(0xb8ccb4, 0x262926, 0.72);
scene.add(hemi);
const amb = new THREE.AmbientLight(0x28302b, 0.45);
scene.add(amb);

const textures = createTextures();
const sfx = new SoundFX();
const world = new WarehouseWorld(scene, textures);
const entities = new EntityManager(scene);
const viewmodel = buildViewmodel();
camera.add(viewmodel.root);

const raycaster = new THREE.Raycaster();

// DOM refs
const ui = {
  hud: document.getElementById('hud'),
  title: document.getElementById('title-overlay'),
  pause: document.getElementById('pause-overlay'),
  shop: document.getElementById('shop-overlay'),
  gameover: document.getElementById('gameover-overlay'),
  wave: document.getElementById('wave-val'),
  kills: document.getElementById('kills-val'),
  cash: document.getElementById('cash-val'),
  dist: document.getElementById('dist-val'),
  shopDist: document.getElementById('shop-dist-val'),
  foes: document.getElementById('foes-val'),
  hp: document.getElementById('hp-val'),
  hpMax: document.getElementById('hp-max-val'),
  hpBar: document.getElementById('hp-bar'),
  weaponName: document.getElementById('weapon-name'),
  ammo: document.getElementById('ammo-text'),
  reload: document.getElementById('reload-text'),
  hitmarker: document.getElementById('hitmarker'),
  shopPrompt: document.getElementById('shop-prompt'),
  banner: document.getElementById('banner'),
  dmgFlash: document.getElementById('damage-flash'),
  shopGrid: document.getElementById('shop-grid'),
  shopCash: document.getElementById('shop-cash'),
  shopHp: document.getElementById('shop-hp'),
  stats: document.getElementById('stats'),
};

// Game state
let mode = 'title'; // title | playing | paused | shop | gameover
let player = {
  pos: new THREE.Vector3(0, 4.9, 6),
  vy: 0,
  onGround: true,
  yaw: 0,
  pitch: 0,
  hp: 100,
  maxHp: 100,
  cash: 40,
  kills: 0,
  maxDist: 0,
  radius: 1.35,
  bobPhase: 0,
  stepTimer: 0,
};
let weapon = createWeaponState();
let wave = 1;
let waveKills = 0;
let waveQuota = 8;
let spawnTimer = 1.0;
let hitmarkerTimer = 0;
let bannerTimer = 0;
let dmgFlashTimer = 0;
let nearShop = false;
let mouseDown = false;
const keys = new Set();

function showBanner(text, dur = 1.8) {
  ui.banner.textContent = text;
  ui.banner.style.opacity = '1';
  bannerTimer = dur;
}

function resetGame() {
  player = {
    pos: new THREE.Vector3(0, 4.9, 6),
    vy: 0,
    onGround: true,
    yaw: 0,
    pitch: 0,
    hp: 100,
    maxHp: 100,
    cash: 40,
    kills: 0,
    maxDist: 0,
    radius: 1.35,
    bobPhase: 0,
    stepTimer: 0,
  };
  weapon = createWeaponState();
  viewmodel.setAppearance(weapon.active);
  wave = 1;
  waveKills = 0;
  waveQuota = 8;
  spawnTimer = 1.2;
  hitmarkerTimer = 0;
  dmgFlashTimer = 0;
  nearShop = false;
  mouseDown = false;
  keys.clear();

  entities.clear();
  world.reset();

  // Seed initial couple enemies ahead
  entities.spawnEnemy('shambler', -6, -42, 1);
  entities.spawnEnemy('shambler', 7, -58, 1);

  updateCamera();
  updateHUD();
  showBanner('WAVE 1', 1.6);
}

function setMode(next) {
  mode = next;
  ui.title.style.display = next === 'title' ? 'flex' : 'none';
  ui.pause.style.display = next === 'paused' ? 'flex' : 'none';
  ui.shop.style.display = next === 'shop' ? 'flex' : 'none';
  ui.gameover.style.display = next === 'gameover' ? 'flex' : 'none';
  ui.hud.style.display = next === 'title' ? 'none' : 'block';
  if (next === 'shop') renderShop();
}

function lockPointer() {
  if (canvas.requestPointerLock) {
    try {
      canvas.requestPointerLock();
    } catch {
      // Ignore if rejected
    }
  }
}

function startGame() {
  sfx.unlock();
  resetGame();
  setMode('playing');
  lockPointer();
}

function resumeGame() {
  sfx.unlock();
  setMode('playing');
  lockPointer();
}

function openShop() {
  if (document.pointerLockElement) document.exitPointerLock();
  setMode('shop');
}

function closeShop() {
  setMode('playing');
  lockPointer();
}

function renderShop() {
  ui.shopCash.textContent = `$${player.cash}`;
  ui.shopHp.textContent = `${player.hp}/${player.maxHp}`;
  ui.shopGrid.innerHTML = '';

  const items = getShopItems(weapon);
  for (const item of items) {
    const canAfford = player.cash >= item.cost;
    const disabled = item.owned || !canAfford || (item.kind === 'heal' && player.hp >= player.maxHp);
    const el = document.createElement('div');
    el.className = 'shop-item' + (disabled ? ' disabled' : '');
    el.innerHTML = `
      <div class="shop-item-top">
        <span>${item.label}</span>
        <span class="shop-cost">${item.owned ? 'OWNED' : `$${item.cost}`}</span>
      </div>
      <div class="shop-desc">${item.desc}</div>
    `;
    if (!disabled) {
      el.addEventListener('click', () => {
        if (player.cash < item.cost) return;
        player.cash -= item.cost;
        if (item.kind === 'heal') {
          player.hp = Math.min(player.maxHp, player.hp + item.amount);
        } else if (item.kind === 'maxhp') {
          player.maxHp += item.amount;
          player.hp = Math.min(player.maxHp, player.hp + item.amount);
          weapon.upgrades.maxHp += 1;
        } else {
          item.buy();
        }
        sfx.buy();
        viewmodel.setAppearance(weapon.active);
        renderShop();
        updateHUD();
      });
    }
    ui.shopGrid.appendChild(el);
  }
}

// Button handlers
document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('resume-btn').addEventListener('click', resumeGame);
document.getElementById('restart-pause-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);
document.getElementById('shop-close-btn').addEventListener('click', closeShop);

// Input handlers
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && mode === 'playing') {
    setMode('paused');
    mouseDown = false;
  }
});

document.addEventListener('mousemove', (e) => {
  if (mode !== 'playing') return;
  const sens = 0.0023;
  player.yaw -= e.movementX * sens;
  player.pitch = Math.max(-1.25, Math.min(1.25, player.pitch - e.movementY * sens));
});

document.addEventListener('mousedown', (e) => {
  if (mode !== 'playing' || e.button !== 0) return;
  sfx.unlock();
  mouseDown = true;
  tryFire();
});

document.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseDown = false;
});

document.addEventListener('keydown', (e) => {
  const code = e.code;
  keys.add(code);

  if (mode === 'shop' && (code === 'KeyE' || code === 'Escape')) {
    e.preventDefault();
    closeShop();
    return;
  }
  if (mode !== 'playing') return;

  if (code === 'KeyR') startReload();
  if (code === 'Digit1') switchWeapon('pistol');
  if (code === 'Digit2') switchWeapon('smg');
  if (code === 'Digit3') switchWeapon('shotgun');
  if (code === 'KeyE' && nearShop) openShop();
  if (code === 'Space' && player.onGround) {
    player.vy = 18.5;
    player.onGround = false;
  }
});

document.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

function switchWeapon(id) {
  if (!weapon.owned[id] || weapon.active === id) return;
  weapon.active = id;
  weapon.reloading = false;
  weapon.reloadTimer = 0;
  weapon.fireTimer = 0.14;
  viewmodel.setAppearance(id);
  updateHUD();
}

function startReload() {
  const def = getEffectiveWeapon(weapon);
  if (weapon.reloading) return;
  if (weapon.mag[weapon.active] >= def.magSize) return;
  if (weapon.reserve[weapon.active] <= 0) {
    sfx.dryFire();
    return;
  }
  weapon.reloading = true;
  weapon.reloadTimer = def.reloadTime;
  sfx.reload();
}

function tryFire() {
  if (weapon.reloading || weapon.fireTimer > 0) return;
  const def = getEffectiveWeapon(weapon);
  if (weapon.mag[weapon.active] <= 0) {
    sfx.dryFire();
    startReload();
    return;
  }

  weapon.mag[weapon.active] -= 1;
  weapon.fireTimer = def.fireRate;
  weapon.recoil = Math.min(1, weapon.recoil + (weapon.active === 'shotgun' ? 0.9 : 0.45));
  weapon.muzzleTimer = 0.05;
  viewmodel.flash.visible = true;
  viewmodel.flash.rotation.z = Math.random() * Math.PI;
  viewmodel.flashLight.intensity = 3.5;

  sfx.shoot(weapon.active);

  const forward = new THREE.Vector3();
  camera.getWorldDirection(forward);
  const muzzleWorld = new THREE.Vector3();
  viewmodel.flash.getWorldPosition(muzzleWorld);

  const worldTargets = world.getRayTargets();
  const enemyTargets = entities.hitMeshes;
  const allTargets = enemyTargets.concat(worldTargets);

  let hitAny = false;
  for (let p = 0; p < def.pellets; p++) {
    const dir = forward.clone();
    dir.x += (Math.random() - 0.5) * def.spread * 2;
    dir.y += (Math.random() - 0.5) * def.spread * 2;
    dir.z += (Math.random() - 0.5) * def.spread * 2;
    dir.normalize();

    raycaster.set(camera.position, dir);
    raycaster.far = def.range;
    const hits = raycaster.intersectObjects(allTargets, false);

    if (hits.length > 0) {
      const h = hits[0];
      entities.spawnTracer(muzzleWorld, h.point, 0xffe49c);
      const enemy = h.object.userData.enemy;
      if (enemy) {
        hitAny = true;
        const killed = entities.damageEnemy(enemy, def.damage, h.point, dir);
        if (killed) {
          sfx.kill();
          player.kills += 1;
          waveKills += 1;
          if (waveKills >= waveQuota) {
            wave += 1;
            waveKills = 0;
            waveQuota = 8 + wave * 3;
            sfx.wave();
            showBanner(`WAVE ${wave}`, 2.0);
          }
        }
      } else {
        entities.spawnParticles(h.point, 0xffe08a, 4, 8);
      }
    } else {
      const end = camera.position.clone().addScaledVector(dir, def.range * 0.7);
      entities.spawnTracer(muzzleWorld, end, 0xffe49c);
    }
  }

  if (hitAny) {
    hitmarkerTimer = 0.12;
    sfx.hit();
  }

  if (weapon.mag[weapon.active] === 0 && weapon.reserve[weapon.active] > 0) {
    startReload();
  }
  updateHUD();
}

function resolveCollisions(pos, radius) {
  const cols = world.getCollidersNear(pos.z, 20);
  // Warehouse side walls
  pos.x = Math.max(-HALF_WIDTH + radius + 0.5, Math.min(HALF_WIDTH - radius - 0.5, pos.x));
  // Sliding rear wall
  const rearZ = world.getRearWallZ();
  if (pos.z > rearZ - radius - 0.5) pos.z = rearZ - radius - 0.5;

  for (const c of cols) {
    const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - nx;
    const dz = pos.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        const push = radius - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      } else {
        pos.x += radius;
      }
    }
  }
}

function damagePlayer(amount) {
  if (mode !== 'playing') return;
  player.hp = Math.max(0, player.hp - amount);
  dmgFlashTimer = 0.2;
  sfx.hurt();
  if (player.hp <= 0) {
    if (document.pointerLockElement) document.exitPointerLock();
    ui.stats.innerHTML = `
      WAVE REACHED: <b style="color:#ffd966">${wave}</b><br />
      DISTANCE: <b style="color:#70f0ff">${player.maxDist} FT</b><br />
      KILLS: <b style="color:#ff7c7c">${player.kills}</b><br />
      CASH LEFT: <b style="color:#54ff8f">$${player.cash}</b>
    `;
    setMode('gameover');
  }
  updateHUD();
}

function updateCamera() {
  camera.position.set(player.pos.x, player.pos.y, player.pos.z);
  const bob = Math.sin(player.bobPhase) * 0.14;
  camera.position.y += bob;
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
}

function spawnWaveEnemy() {
  const maxActive = Math.min(26, 6 + wave * 2);
  if (entities.enemies.length >= maxActive) return;

  const ahead = Math.random() < 0.85;
  const dist = ahead ? 55 + Math.random() * 65 : 28 + Math.random() * 20;
  const z = ahead ? player.pos.z - dist : Math.min(world.getRearWallZ() - 4, player.pos.z + dist);
  const x = (Math.random() - 0.5) * (HALF_WIDTH * 1.65);
  const type = pickEnemyType(wave);
  entities.spawnEnemy(type, x, z, wave);
}

function updateEnemies(dt) {
  const worldTargets = world.getRayTargets();

  for (let i = entities.enemies.length - 1; i >= 0; i--) {
    const e = entities.enemies[i];
    // Recycle enemies far behind the player
    if (e.pos.z > world.getRearWallZ() + 18) {
      scene.remove(e.group);
      entities.enemies.splice(i, 1);
      entities.rebuildHitMeshes();
      continue;
    }

    if (e.flashTimer > 0) {
      e.flashTimer -= dt;
      if (e.flashTimer <= 0) {
        e.mats[0].color.setHex(e.baseColor);
        e.mats[1].color.setHex(e.baseAccent);
      }
    }

    const toPx = player.pos.x - e.pos.x;
    const toPz = player.pos.z - e.pos.z;
    const dist = Math.hypot(toPx, toPz) || 0.001;
    const dirX = toPx / dist;
    const dirZ = toPz / dist;

    // Face player
    e.group.rotation.y = Math.atan2(dirX, dirZ);

    let moveX = 0;
    let moveZ = 0;

    if (e.ranged) {
      // Hold mid-range & strafe
      if (dist > 28) {
        moveX = dirX;
        moveZ = dirZ;
      } else if (dist < 14) {
        moveX = -dirX * 0.7;
        moveZ = -dirZ * 0.7;
      } else {
        moveX = -dirZ * 0.55 * e.strafeDir;
        moveZ = dirX * 0.55 * e.strafeDir;
      }
    } else if (e.type === 'runner') {
      e.phase += dt * 5.2;
      const zig = Math.sin(e.phase) * 0.55;
      moveX = dirX - dirZ * zig;
      moveZ = dirZ + dirX * zig;
    } else {
      moveX = dirX;
      moveZ = dirZ;
    }

    const len = Math.hypot(moveX, moveZ) || 1;
    e.pos.x += (moveX / len) * e.speed * dt + e.vx * dt;
    e.pos.z += (moveZ / len) * e.speed * dt + e.vz * dt;
    e.vx *= Math.pow(0.002, dt);
    e.vz *= Math.pow(0.002, dt);

    // Simple separation between enemies
    for (let j = 0; j < entities.enemies.length; j++) {
      if (i === j) continue;
      const o = entities.enemies[j];
      const sx = e.pos.x - o.pos.x;
      const sz = e.pos.z - o.pos.z;
      const minD = e.radius + o.radius;
      const sd2 = sx * sx + sz * sz;
      if (sd2 < minD * minD && sd2 > 0.0001) {
        const sd = Math.sqrt(sd2);
        const push = (minD - sd) * 0.45;
        e.pos.x += (sx / sd) * push;
        e.pos.z += (sz / sd) * push;
      }
    }

    resolveCollisions(e.pos, e.radius);

    // Walk animation
    const walk = Math.sin(performance.now() * 0.009 + e.phase) * 0.55;
    e.parts.legL.rotation.x = walk;
    e.parts.legR.rotation.x = -walk;
    e.parts.armL.rotation.x = -walk * 0.6;
    e.parts.armR.rotation.x = e.ranged ? -0.9 : walk * 0.6;

    // Attack logic
    e.cooldown -= dt;
    if (e.cooldown <= 0 && dist <= e.attackRange) {
      if (e.ranged) {
        const origin = new THREE.Vector3(e.pos.x, 4.2, e.pos.z);
        const target = player.pos.clone();
        const shootDir = target.clone().sub(origin).normalize();
        raycaster.set(origin, shootDir);
        raycaster.far = dist;
        const blocked = raycaster.intersectObjects(worldTargets, false).length > 0;
        if (!blocked) {
          sfx.enemyShoot();
          const spreadTarget = target.clone();
          spreadTarget.x += (Math.random() - 0.5) * 1.8;
          spreadTarget.y += (Math.random() - 0.5) * 1.2;
          entities.spawnTracer(origin, spreadTarget, 0x45e8ff);
          if (Math.random() < 0.58) damagePlayer(e.damage);
          e.cooldown = e.attackCd;
        } else {
          e.cooldown = 0.4;
        }
      } else {
        damagePlayer(e.damage);
        e.cooldown = e.attackCd;
      }
    }
  }
}

function updatePickups(dt) {
  for (let i = entities.pickups.length - 1; i >= 0; i--) {
    const p = entities.pickups[i];
    p.age += dt;
    p.mesh.rotation.y += dt * 2.8;
    p.mesh.position.y = 1.25 + Math.sin(p.age * 4) * 0.25;

    const dx = player.pos.x - p.mesh.position.x;
    const dz = player.pos.z - p.mesh.position.z;
    const dist = Math.hypot(dx, dz);

    // Slight magnet pull
    if (dist < 10) {
      p.mesh.position.x += (dx / (dist || 1)) * 18 * dt;
      p.mesh.position.z += (dz / (dist || 1)) * 18 * dt;
    }

    if (dist < 3.2 || p.age > 35) {
      if (dist < 3.2) {
        if (p.kind === 'cash') player.cash += p.value;
        else if (p.kind === 'med') player.hp = Math.min(player.maxHp, player.hp + p.value);
        else if (p.kind === 'ammo') {
          weapon.reserve.pistol += 24;
          if (weapon.owned.smg) weapon.reserve.smg += 45;
          if (weapon.owned.shotgun) weapon.reserve.shotgun += 10;
        }
        sfx.pickup();
        updateHUD();
      }
      scene.remove(p.mesh);
      entities.pickups.splice(i, 1);
    }
  }
}

function updateLights(time) {
  for (const bay of world.bays.values()) {
    for (const l of bay.lights) {
      if (l.isShop) {
        l.light.intensity = 2.4 + Math.sin(time * 4 + l.flickerSeed) * 0.35;
      } else {
        const flick = Math.sin(time * 13 + l.flickerSeed) * Math.sin(time * 3.7 + l.flickerSeed);
        l.light.intensity = flick > 0.88 ? 0.45 : 1.5;
      }
    }
  }
}

function updateHUD() {
  const def = getEffectiveWeapon(weapon);
  ui.wave.textContent = wave;
  ui.kills.textContent = player.kills;
  ui.cash.textContent = `$${player.cash}`;
  ui.dist.textContent = player.maxDist;
  ui.shopDist.textContent = world.getNextShopDistance(player.pos.z);
  ui.foes.textContent = entities.enemies.length;
  ui.hp.textContent = player.hp;
  ui.hpMax.textContent = player.maxHp;
  ui.hpBar.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
  ui.weaponName.textContent = def.name;
  ui.ammo.textContent = `${weapon.mag[weapon.active]} / ${weapon.reserve[weapon.active]}`;
  ui.reload.textContent = weapon.reloading ? 'RELOADING...' : '';
  ui.shopPrompt.style.display = nearShop && mode === 'playing' ? 'block' : 'none';
}

let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  updateLights(now * 0.001);

  if (mode === 'playing') {
    // Player movement
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const baseSpeed = 20 * (1 + weapon.upgrades.speed * 0.1);
    const speed = sprint ? baseSpeed * 1.42 : baseSpeed;

    let fwd = 0;
    let strafe = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) strafe += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) strafe -= 1;

    const moving = fwd !== 0 || strafe !== 0;
    if (moving) {
      const sin = Math.sin(player.yaw);
      const cos = Math.cos(player.yaw);
      let vx = -sin * fwd + cos * strafe;
      let vz = -cos * fwd - sin * strafe;
      const len = Math.hypot(vx, vz) || 1;
      vx /= len;
      vz /= len;
      player.pos.x += vx * speed * dt;
      player.pos.z += vz * speed * dt;

      player.bobPhase += dt * (sprint ? 14 : 9.5);
      player.stepTimer -= dt;
      if (player.stepTimer <= 0 && player.onGround) {
        sfx.step();
        player.stepTimer = sprint ? 0.28 : 0.4;
      }
    }

    // Gravity & jump
    player.vy -= 48 * dt;
    player.pos.y += player.vy * dt;
    if (player.pos.y <= 4.9) {
      player.pos.y = 4.9;
      player.vy = 0;
      player.onGround = true;
    }

    resolveCollisions(player.pos, player.radius);
    world.update(player.pos.z);

    const distFt = Math.max(0, Math.floor(-player.pos.z));
    if (distFt > player.maxDist) player.maxDist = distFt;

    // Shop proximity check
    const sp = world.getNearestShop(player.pos);
    nearShop = !!(sp && sp.dist < 14);

    // Weapon timers
    if (weapon.fireTimer > 0) weapon.fireTimer -= dt;
    if (weapon.reloading) {
      weapon.reloadTimer -= dt;
      if (weapon.reloadTimer <= 0) {
        const def = getEffectiveWeapon(weapon);
        const need = def.magSize - weapon.mag[weapon.active];
        const take = Math.min(need, weapon.reserve[weapon.active]);
        weapon.mag[weapon.active] += take;
        weapon.reserve[weapon.active] -= take;
        weapon.reloading = false;
      }
    }
    if (mouseDown && WEAPON_DEFS[weapon.active].auto) {
      tryFire();
    }

    // Muzzle flash & recoil decay
    if (weapon.muzzleTimer > 0) {
      weapon.muzzleTimer -= dt;
      if (weapon.muzzleTimer <= 0) {
        viewmodel.flash.visible = false;
        viewmodel.flashLight.intensity = 0;
      }
    }
    weapon.recoil = Math.max(0, weapon.recoil - dt * 6.5);
    const swayX = Math.cos(player.bobPhase * 0.5) * 0.025;
    const swayY = Math.abs(Math.sin(player.bobPhase * 0.5)) * 0.025;
    const reloadDip = weapon.reloading ? -0.25 : 0;
    viewmodel.gunGroup.position.set(
      0.55 + swayX,
      -0.46 - swayY + reloadDip,
      -0.95 + weapon.recoil * 0.2
    );
    viewmodel.gunGroup.rotation.x = weapon.recoil * 0.22 + (weapon.reloading ? -0.35 : 0);

    // Enemy spawning
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnWaveEnemy();
      spawnTimer = Math.max(0.45, 2.1 - wave * 0.14);
    }

    updateEnemies(dt);
    updatePickups(dt);
    entities.updateParticlesAndTracers(dt);
    updateCamera();

    // Feedback timers
    if (hitmarkerTimer > 0) {
      hitmarkerTimer -= dt;
      ui.hitmarker.style.opacity = hitmarkerTimer > 0 ? '1' : '0';
    }
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) ui.banner.style.opacity = '0';
    }
    if (dmgFlashTimer > 0) {
      dmgFlashTimer -= dt;
      ui.dmgFlash.style.opacity = dmgFlashTimer > 0 ? String(dmgFlashTimer * 2.2) : '0';
    }

    updateHUD();
  } else if (mode === 'title') {
    // Slow atmospheric camera pan on title screen
    const t = now * 0.0004;
    camera.position.set(Math.sin(t) * 6, 7.5, 4);
    camera.lookAt(Math.sin(t * 0.7) * 3, 6, -70);
  }

  renderer.render(scene, camera);
}

// Init world for title backdrop
world.reset(1337);
setMode('title');
requestAnimationFrame(loop);
