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

// Full native resolution smooth rendering (no pixelation)
const BASE_FOV = 98;
const SPRINT_FOV = 110;

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});

function getRenderSize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  return {
    w: Math.max(1, Math.floor(window.innerWidth * dpr)),
    h: Math.max(1, Math.floor(window.innerHeight * dpr)),
    dpr,
  };
}

let rtSize = getRenderSize();
renderer.setPixelRatio(rtSize.dpr);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.38;

// Smooth full-res offscreen target for fisheye lens pass
const renderTarget = new THREE.WebGLRenderTarget(rtSize.w, rtSize.h, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  depthBuffer: true,
});

const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = new THREE.ShaderMaterial({
  uniforms: {
    tDiffuse: { value: renderTarget.texture },
    uTime: { value: 0 },
    uDistort: { value: 0.28 },
    uHurt: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDistort;
    uniform float uHurt;
    varying vec2 vUv;

    vec2 fisheye(vec2 uv, float k) {
      vec2 p = uv * 2.0 - 1.0;
      float r2 = dot(p, p);
      p *= (1.0 - k * 0.22) * (1.0 + k * r2);
      return p * 0.5 + 0.5;
    }

    void main() {
      vec2 uv = fisheye(vUv, uDistort);
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.06, 0.07, 0.09, 1.0);
        return;
      }

      // Subtle edge chromatic aberration for fisheye lens feel
      vec2 centerVec = uv - 0.5;
      float edge = dot(centerVec, centerVec);
      vec2 ca = centerVec * edge * 0.014;
      float r = texture2D(tDiffuse, uv + ca).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - ca).b;
      vec3 col = vec3(r, g, b);

      // Vibrant playful contrast & saturation boost
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(luma), col, 1.38);
      col = pow(max(col, 0.0), vec3(0.9));

      // Very light lens edge darkening
      float vig = smoothstep(1.12, 0.42, edge * 1.35);
      col *= mix(0.84, 1.0, vig);

      // Hurt crimson pulse
      col = mix(col, vec3(0.92, 0.06, 0.06), uHurt * 0.48);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
postScene.add(postQuad);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x3a6f8c);
scene.fog = new THREE.FogExp2(0x46809e, 0.0026);

const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.12, 420);
scene.add(camera);

window.addEventListener('resize', () => {
  rtSize = getRenderSize();
  renderer.setPixelRatio(rtSize.dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderTarget.setSize(rtSize.w, rtSize.h);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// Bright, sunny, playful warehouse lighting
const hemi = new THREE.HemisphereLight(0xf7fdff, 0x7a967a, 1.85);
scene.add(hemi);
const amb = new THREE.AmbientLight(0x6c8799, 0.85);
scene.add(amb);

// Floating glowing pollen/spore motes for depth & playful atmosphere
const dustCount = 320;
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * 90;
  dustPos[i * 3 + 1] = Math.random() * 42 + 1;
  dustPos[i * 3 + 2] = (Math.random() - 0.5) * 140;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dustMat = new THREE.PointsMaterial({
  color: 0xd9ff8c,
  size: 0.42,
  transparent: true,
  opacity: 0.6,
});
const dust = new THREE.Points(dustGeo, dustMat);
scene.add(dust);

const textures = createTextures();
const sfx = new SoundFX();
const world = new WarehouseWorld(scene, textures);
const entities = new EntityManager(scene, textures.blood);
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
  heartTimer: 0,
  shake: 0,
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
    heartTimer: 0,
    shake: 0,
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

  entities.spawnEnemy('shambler', -12, -74, 1);
  entities.spawnEnemy('shambler', 14, -92, 1);

  updateCamera(0);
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
      // Ignore rejection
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

  const items = getShopItems(weapon, player.kills);
  for (const item of items) {
    const canAfford = player.cash >= item.cost;
    const disabled =
      item.owned ||
      item.locked ||
      !canAfford ||
      (item.kind === 'heal' && player.hp >= player.maxHp);
    const el = document.createElement('div');
    el.className = 'shop-item' + (disabled ? ' disabled' : '');
    el.innerHTML = `
      <div class="shop-item-top">
        <span>${item.label}</span>
        <span class="shop-cost">${item.owned ? 'OWNED' : item.locked ? 'LOCKED' : `$${item.cost}`}</span>
      </div>
      <div class="shop-desc">${item.desc}</div>
    `;
    el.addEventListener('mouseenter', () => {
      if (!disabled) sfx.shopHover();
    });
    el.addEventListener('click', () => {
      if (disabled) {
        sfx.shopError();
        return;
      }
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
    ui.shopGrid.appendChild(el);
  }
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('resume-btn').addEventListener('click', resumeGame);
document.getElementById('restart-pause-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);
document.getElementById('shop-close-btn').addEventListener('click', closeShop);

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

document.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('mousedown', (e) => {
  if (mode !== 'playing') return;
  sfx.unlock();
  if (e.button === 0) {
    mouseDown = true;
    tryFire();
  } else if (e.button === 2) {
    weapon.aiming = true;
  }
});

document.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseDown = false;
  if (e.button === 2) weapon.aiming = false;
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
    player.vy = 18.8;
    player.onGround = false;
    sfx.jump();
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
  sfx.switchWeapon();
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
  sfx.reload(weapon.active);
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
  weapon.recoil = Math.min(1, weapon.recoil + (weapon.active === 'shotgun' ? 0.95 : 0.45));
  if (weapon.active === 'pistol') weapon.slideKick = 1.0;
  if (weapon.active === 'shotgun') weapon.pumpPhase = 1.0;
  player.shake = Math.min(0.65, player.shake + (weapon.active === 'shotgun' ? 0.42 : 0.14));

  weapon.muzzleTimer = 0.055;
  viewmodel.flash.visible = true;
  viewmodel.flash.rotation.z = Math.random() * Math.PI;
  viewmodel.flashLight.intensity = weapon.active === 'shotgun' ? 5.2 : 3.8;

  sfx.shoot(weapon.active);

  const forward = new THREE.Vector3();
  camera.getWorldDirection(forward);
  const muzzleWorld = new THREE.Vector3();
  viewmodel.flash.getWorldPosition(muzzleWorld);

  const worldTargets = world.getRayTargets();
  const allTargets = entities.hitMeshes.concat(worldTargets);

  let hitAny = false;
  let hitSurface = false;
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
          sfx.kill(enemy.type);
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
        hitSurface = true;
        entities.spawnParticles(h.point, 0xffe08a, 4, 8);
      }
    } else {
      const end = camera.position.clone().addScaledVector(dir, def.range * 0.7);
      entities.spawnTracer(muzzleWorld, end, 0xffe49c);
    }
  }

  if (hitAny) {
    hitmarkerTimer = 0.12;
    sfx.hit(weapon.active === 'shotgun');
  } else if (hitSurface) {
    if (Math.random() < 0.45) sfx.ricochet();
    else sfx.crateHit();
  }

  if (weapon.mag[weapon.active] === 0 && weapon.reserve[weapon.active] > 0) {
    startReload();
  }
  updateHUD();
}

function resolveCollisions(pos, radius) {
  const cols = world.getCollidersNear(pos.z, 35);
  const rearZ = world.getRearWallZ();

  // 3 iterative passes so sliding between adjacent boxes never clips through
  for (let pass = 0; pass < 3; pass++) {
    // Solid outer walls
    pos.x = Math.max(-HALF_WIDTH + radius + 0.5, Math.min(HALF_WIDTH - radius - 0.5, pos.x));
    if (pos.z > rearZ - radius - 0.5) pos.z = rearZ - radius - 0.5;

    for (const c of cols) {
      const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - nx;
      const dz = pos.z - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        if (d2 > 0.00001) {
          const d = Math.sqrt(d2);
          const push = radius - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        } else {
          // Inside box center: push out along nearest edge (MTV)
          const left = Math.abs(pos.x - c.minX);
          const right = Math.abs(c.maxX - pos.x);
          const front = Math.abs(pos.z - c.minZ);
          const back = Math.abs(c.maxZ - pos.z);
          const m = Math.min(left, right, front, back);
          if (m === left) pos.x = c.minX - radius;
          else if (m === right) pos.x = c.maxX + radius;
          else if (m === front) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
      }
    }
  }
}

function damagePlayer(amount) {
  if (mode !== 'playing') return;
  player.hp = Math.max(0, player.hp - amount);
  dmgFlashTimer = 0.24;
  player.shake = Math.min(0.9, player.shake + 0.45);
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

function updateCamera(dt, sprint = false) {
  const targetFov = weapon.aiming && !weapon.reloading ? 62 : sprint ? SPRINT_FOV : BASE_FOV;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 11);
  camera.updateProjectionMatrix();

  player.shake = Math.max(0, player.shake - dt * 2.8);
  const sx = (Math.random() - 0.5) * player.shake * 0.18;
  const sy = (Math.random() - 0.5) * player.shake * 0.18;

  camera.position.set(player.pos.x + sx, player.pos.y + sy, player.pos.z);
  const bob = Math.sin(player.bobPhase) * 0.16;
  camera.position.y += bob;
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch + player.shake * 0.03;
}

function spawnWaveEnemy() {
  const maxActive = Math.min(26, 6 + wave * 2);
  if (entities.enemies.length >= maxActive) return;

  const MIN_DIST_FROM_PLAYER = 56;
  const type = pickEnemyType(wave);

  for (let attempt = 0; attempt < 16; attempt++) {
    // Always spawn downrange ahead of the player so nothing pops on top of you
    const distAhead = 68 + Math.random() * 95;
    const z = player.pos.z - distAhead;
    const x = (Math.random() - 0.5) * (HALF_WIDTH * 1.72);

    const dPlayer = Math.hypot(x - player.pos.x, z - player.pos.z);
    if (dPlayer < MIN_DIST_FROM_PLAYER) continue;
    if (world.isBlocked(x, z, 3.0)) continue;

    // Keep clear of shop safe counters
    const sp = world.getNearestShop({ x, z });
    if (sp && sp.dist < 18) continue;

    // Avoid overlapping existing enemies
    let crowded = false;
    for (const e of entities.enemies) {
      if (Math.hypot(x - e.pos.x, z - e.pos.z) < 6.5) {
        crowded = true;
        break;
      }
    }
    if (crowded) continue;

    entities.spawnEnemy(type, x, z, wave);
    return;
  }
}

function updateEnemies(dt, time) {
  const worldTargets = world.getRayTargets();

  for (let i = entities.enemies.length - 1; i >= 0; i--) {
    const e = entities.enemies[i];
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

    e.group.rotation.y = Math.atan2(dirX, dirZ);
    // Keep floating HP bar facing player & pulse glowing aura ring
    if (e.hpGroup.visible) e.hpGroup.rotation.y = 0;
    if (e.auraGroup) {
      const pulse = 1 + Math.sin(time * 4.5 + e.phase) * 0.1;
      e.auraGroup.scale.setScalar(e.auraBaseScale * pulse);
      e.auraGroup.rotation.y += dt * 1.4;
    }

    let moveX = 0;
    let moveZ = 0;

    if (e.ranged) {
      if (dist > 28) { moveX = dirX; moveZ = dirZ; }
      else if (dist < 14) { moveX = -dirX * 0.7; moveZ = -dirZ * 0.7; }
      else { moveX = -dirZ * 0.55 * e.strafeDir; moveZ = dirX * 0.55 * e.strafeDir; }
    } else if (e.type === 'runner') {
      e.phase += dt * 5.6;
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

    // Articulated type-specific animation
    if (e.attackAnim > 0) e.attackAnim = Math.max(0, e.attackAnim - dt * 3.8);
    const freq = e.type === 'runner' ? 14 : e.type === 'loader' ? 5.2 : 8.5;
    const t = time * freq + e.phase;
    const stride = Math.sin(t);
    const strideCos = Math.cos(t);
    const p = e.parts;

    p.legL.hip.rotation.x = stride * 0.62;
    p.legR.hip.rotation.x = -stride * 0.62;
    p.legL.knee.rotation.x = Math.max(0, -strideCos) * 0.72;
    p.legR.knee.rotation.x = Math.max(0, strideCos) * 0.72;

    if (e.type === 'shambler') {
      p.torsoPivot.rotation.x = 0.18 + Math.sin(t * 0.5) * 0.06;
      p.torsoPivot.rotation.z = stride * 0.08;
      p.headPivot.rotation.z = Math.sin(t * 0.7) * 0.18;
      p.armL.shoulder.rotation.x = -0.95 + stride * 0.25 - e.attackAnim * 0.9;
      p.armR.shoulder.rotation.x = -1.05 - stride * 0.25 - e.attackAnim * 0.9;
      p.armL.elbow.rotation.x = -0.35;
      p.armR.elbow.rotation.x = -0.35;
    } else if (e.type === 'runner') {
      p.torsoPivot.rotation.x = 0.36;
      p.torsoPivot.rotation.z = Math.sin(e.phase) * 0.14;
      p.headPivot.rotation.x = -0.22;
      p.armL.shoulder.rotation.x = -stride * 0.85 - e.attackAnim * 0.7;
      p.armR.shoulder.rotation.x = stride * 0.85 - e.attackAnim * 0.7;
      p.armL.elbow.rotation.x = -0.95;
      p.armR.elbow.rotation.x = -0.95;
    } else if (e.type === 'gunner') {
      p.torsoPivot.rotation.x = 0.06;
      p.torsoPivot.rotation.y = 0.18;
      p.armR.shoulder.rotation.x = -1.35 + e.attackAnim * 0.35;
      p.armR.elbow.rotation.x = -0.15;
      p.armL.shoulder.rotation.x = -0.9;
      p.armL.elbow.rotation.x = -0.55;
      // Visor glow flash before shooting
      const charge = e.cooldown < 0.45 && e.cooldown > 0;
      e.matEye.color.setHex(charge ? 0xffffff : e.baseEye);
    } else {
      // Heavy loader hydraulic stomp
      p.torsoPivot.rotation.y = stride * 0.14;
      p.torsoPivot.rotation.x = 0.1 + Math.abs(stride) * 0.05;
      p.armL.shoulder.rotation.x = -0.35 + stride * 0.4 - e.attackAnim * 1.4;
      p.armR.shoulder.rotation.x = -0.35 - stride * 0.4 - e.attackAnim * 1.4;
      p.armL.elbow.rotation.x = -0.55;
      p.armR.elbow.rotation.x = -0.55;
    }

    // Attack logic
    const prevCd = e.cooldown;
    e.cooldown -= dt;
    if (e.ranged && prevCd >= 0.4 && e.cooldown < 0.4 && dist <= e.attackRange) {
      sfx.enemyTelegraph();
    }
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
          e.attackAnim = 1.0;
          const spreadTarget = target.clone();
          spreadTarget.x += (Math.random() - 0.5) * 1.8;
          spreadTarget.y += (Math.random() - 0.5) * 1.2;
          entities.spawnTracer(origin, spreadTarget, 0x45f0ff);
          if (Math.random() < 0.58) damagePlayer(e.damage);
          e.cooldown = e.attackCd;
        } else {
          e.cooldown = 0.4;
        }
      } else {
        sfx.enemyMelee();
        e.attackAnim = 1.0;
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
        sfx.pickup(p.kind);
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
        l.light.intensity = 4.2 + Math.sin(time * 4 + l.flickerSeed) * 0.45;
      } else {
        const flick = Math.sin(time * 13 + l.flickerSeed) * Math.sin(time * 3.7 + l.flickerSeed);
        l.light.intensity = flick > 0.94 ? 1.8 : 3.4;
      }
    }
  }
}

function updateDust(dt) {
  dust.position.z = player.pos.z - 35;
  const pos = dust.geometry.attributes.position.array;
  for (let i = 0; i < dustCount; i++) {
    pos[i * 3 + 1] -= dt * 0.45;
    if (pos[i * 3 + 1] < 0.8) pos[i * 3 + 1] = 43;
  }
  dust.geometry.attributes.position.needsUpdate = true;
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
  ui.weaponName.textContent = def.tier > 1 ? `${def.name} LV.${def.tier}` : def.name;
  ui.ammo.textContent = `${weapon.mag[weapon.active]} / ${weapon.reserve[weapon.active]}`;
  ui.reload.textContent = weapon.reloading ? 'RELOADING...' : weapon.aiming ? 'ADS' : '';
  ui.shopPrompt.style.display = nearShop && mode === 'playing' ? 'block' : 'none';
  document.getElementById('crosshair').style.opacity = weapon.aiming && !weapon.reloading ? '0.28' : '1';
}

let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  const time = now * 0.001;
  lastTime = now;

  updateLights(time);
  world.updateOrganicAnimations(time);
  updateDust(dt);

  if (mode === 'playing') {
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

      player.bobPhase += dt * (sprint ? 14.5 : 9.5);
      player.stepTimer -= dt;
      if (player.stepTimer <= 0 && player.onGround) {
        sfx.step();
        player.stepTimer = sprint ? 0.27 : 0.4;
      }
    }

    const wasAir = !player.onGround;
    player.vy -= 48 * dt;
    player.pos.y += player.vy * dt;
    if (player.pos.y <= 4.9) {
      player.pos.y = 4.9;
      if (wasAir && player.vy < -10) sfx.land();
      player.vy = 0;
      player.onGround = true;
    }

    resolveCollisions(player.pos, player.radius);
    world.update(player.pos.z);

    const distFt = Math.max(0, Math.floor(-player.pos.z));
    if (distFt > player.maxDist) player.maxDist = distFt;

    const sp = world.getNearestShop(player.pos);
    nearShop = !!(sp && sp.dist < 14);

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
    if (mouseDown && WEAPON_DEFS[weapon.active].auto) tryFire();

    if (weapon.muzzleTimer > 0) {
      weapon.muzzleTimer -= dt;
      if (weapon.muzzleTimer <= 0) {
        viewmodel.flash.visible = false;
        viewmodel.flashLight.intensity = 0;
      }
    }
    viewmodel.updateAnimations(weapon, player.bobPhase, dt);

    // Low HP heartbeat
    if (player.hp > 0 && player.hp <= player.maxHp * 0.3) {
      player.heartTimer -= dt;
      if (player.heartTimer <= 0) {
        sfx.heartbeat();
        player.heartTimer = 0.9;
      }
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnWaveEnemy();
      spawnTimer = Math.max(0.45, 2.1 - wave * 0.14);
    }

    updateEnemies(dt, time);
    updatePickups(dt);
    entities.updateParticlesAndTracers(dt);
    updateCamera(dt, sprint && moving);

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
      ui.dmgFlash.style.opacity = dmgFlashTimer > 0 ? String(dmgFlashTimer * 2.0) : '0';
    }

    updateHUD();
  } else if (mode === 'title') {
    const t = now * 0.0004;
    camera.fov = BASE_FOV;
    camera.updateProjectionMatrix();
    camera.position.set(Math.sin(t) * 14, 15, 6);
    camera.lookAt(Math.sin(t * 0.7) * 8, 12, -110);
  }

  // Render scene to low-res target, then run fisheye + PS2 dither shader pass
  postMat.uniforms.uTime.value = time;
  postMat.uniforms.uHurt.value = Math.min(1, dmgFlashTimer * 3.5);
  renderer.setRenderTarget(renderTarget);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
}

world.reset(1337);
setMode('title');
requestAnimationFrame(loop);
