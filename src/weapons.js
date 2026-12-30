import * as THREE from 'three';

export const WEAPON_DEFS = {
  pistol: {
    id: 'pistol',
    name: 'M92 PISTOL',
    damage: 22,
    fireRate: 0.21,
    reloadTime: 1.05,
    magSize: 12,
    spread: 0.011,
    pellets: 1,
    range: 150,
    auto: false,
    cost: 0,
  },
  smg: {
    id: 'smg',
    name: 'MP-50 SMG',
    damage: 14,
    fireRate: 0.082,
    reloadTime: 1.25,
    magSize: 30,
    spread: 0.03,
    pellets: 1,
    range: 130,
    auto: true,
    cost: 180,
  },
  shotgun: {
    id: 'shotgun',
    name: 'M870 SHOTGUN',
    damage: 16,
    fireRate: 0.68,
    reloadTime: 1.45,
    magSize: 6,
    spread: 0.072,
    pellets: 6,
    range: 70,
    auto: false,
    cost: 280,
  },
};

export function createWeaponState() {
  return {
    owned: { pistol: true, smg: false, shotgun: false },
    active: 'pistol',
    mag: { pistol: 12, smg: 30, shotgun: 6 },
    reserve: { pistol: 96, smg: 120, shotgun: 24 },
    gunTiers: { pistol: 1, smg: 1, shotgun: 1 },
    upgrades: {
      damage: 0,
      fireRate: 0,
      mag: 0,
      maxHp: 0,
      speed: 0,
    },
    fireTimer: 0,
    reloadTimer: 0,
    reloading: false,
    recoil: 0,
    slideKick: 0,
    pumpPhase: 0,
    muzzleTimer: 0,
    aiming: false,
    adsBlend: 0,
  };
}

export function getEffectiveWeapon(state, id = state.active) {
  const base = WEAPON_DEFS[id];
  const tier = (state.gunTiers && state.gunTiers[id]) || 1;
  const tierBonus = tier - 1;
  return {
    ...base,
    tier,
    damage: Math.round(base.damage * (1 + state.upgrades.damage * 0.2 + tierBonus * 0.35)),
    fireRate: Math.max(0.04, base.fireRate * Math.pow(0.9, state.upgrades.fireRate + tierBonus * 0.8)),
    magSize: base.magSize + Math.round(base.magSize * (0.2 * state.upgrades.mag + 0.25 * tierBonus)),
    spread: base.spread * (state.aiming && id === state.active ? 0.32 : 1.0),
  };
}

function addBox(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

export function buildViewmodel() {
  const root = new THREE.Group();
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.46, -0.4, -0.78);
  root.add(gunGroup);

  const gunSteel = new THREE.MeshLambertMaterial({ color: 0x3b4147 });
  const slideMat = new THREE.MeshLambertMaterial({ color: 0x565e66 });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1b1f23 });
  const chrome = new THREE.MeshLambertMaterial({ color: 0x8c969e });
  const polymer = new THREE.MeshLambertMaterial({ color: 0x26292b });
  const wood = new THREE.MeshLambertMaterial({ color: 0x6b4222 });
  const woodDark = new THREE.MeshLambertMaterial({ color: 0x452913 });
  const brass = new THREE.MeshLambertMaterial({ color: 0xcfa438 });
  const glove = new THREE.MeshLambertMaterial({ color: 0x222624 });
  const sleeve = new THREE.MeshLambertMaterial({ color: 0x3c4738 });
  const redDot = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
  const sightDot = new THREE.MeshBasicMaterial({ color: 0x5cff8c });

  // === M92 PISTOL ===
  const pistol = new THREE.Group();
  const pSlide = new THREE.Group();
  // Slide body + ejection port + serrations + iron sights
  addBox(pSlide, 0.135, 0.115, 0.56, slideMat, 0, 0.085, -0.14);
  addBox(pSlide, 0.14, 0.04, 0.16, darkMetal, 0, 0.105, -0.1); // port
  addBox(pSlide, 0.025, 0.04, 0.03, sightDot, 0, 0.155, -0.39); // front sight
  addBox(pSlide, 0.04, 0.038, 0.025, darkMetal, -0.042, 0.155, 0.11); // rear L
  addBox(pSlide, 0.04, 0.038, 0.025, darkMetal, 0.042, 0.155, 0.11); // rear R
  addBox(pSlide, 0.018, 0.018, 0.02, sightDot, -0.042, 0.16, 0.125);
  addBox(pSlide, 0.018, 0.018, 0.02, sightDot, 0.042, 0.16, 0.125);
  pistol.add(pSlide);
  // Exposed barrel & recoil guide
  addBox(pistol, 0.068, 0.068, 0.64, chrome, 0, 0.085, -0.2);
  addBox(pistol, 0.045, 0.045, 0.04, darkMetal, 0, 0.085, -0.525); // bore
  // Lower frame & rail
  addBox(pistol, 0.115, 0.085, 0.52, gunSteel, 0, -0.005, -0.11);
  addBox(pistol, 0.09, 0.03, 0.2, darkMetal, 0, -0.055, -0.27); // under rail
  // Trigger guard & trigger
  addBox(pistol, 0.04, 0.018, 0.15, darkMetal, 0, -0.11, -0.02);
  addBox(pistol, 0.04, 0.075, 0.02, darkMetal, 0, -0.075, -0.09);
  addBox(pistol, 0.02, 0.055, 0.02, gunSteel, 0, -0.07, 0.0, 0.25);
  // Grip + rubber panels + mag baseplate
  addBox(pistol, 0.11, 0.29, 0.145, gunSteel, 0, -0.17, 0.11, 0.22);
  addBox(pistol, 0.122, 0.22, 0.115, polymer, 0, -0.165, 0.11, 0.22);
  addBox(pistol, 0.115, 0.03, 0.155, darkMetal, 0, -0.32, 0.145, 0.22);
  // Right & left gloved hands
  addBox(pistol, 0.16, 0.15, 0.2, glove, 0.02, -0.16, 0.14, 0.2);
  addBox(pistol, 0.17, 0.14, 0.36, sleeve, 0.07, -0.26, 0.36, 0.32, -0.15);
  addBox(pistol, 0.14, 0.13, 0.19, glove, -0.07, -0.21, 0.09, 0.22, 0.35);
  addBox(pistol, 0.16, 0.13, 0.38, sleeve, -0.22, -0.31, 0.32, 0.28, 0.45);
  gunGroup.add(pistol);

  // === MP-50 SMG ===
  const smg = new THREE.Group();
  // Upper & lower receiver
  addBox(smg, 0.14, 0.14, 0.56, darkMetal, 0, 0.07, -0.08);
  addBox(smg, 0.125, 0.08, 0.44, gunSteel, 0, -0.02, -0.02);
  // Perforated barrel shroud + barrel + muzzle brake
  const shroud = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.36, 8),
    polymer
  );
  shroud.rotation.x = Math.PI / 2;
  shroud.position.set(0, 0.055, -0.45);
  smg.add(shroud);
  const sBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.26, 8),
    chrome
  );
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.055, -0.68);
  smg.add(sBarrel);
  addBox(smg, 0.075, 0.075, 0.09, darkMetal, 0, 0.055, -0.8); // brake
  // Curved magazine
  addBox(smg, 0.075, 0.24, 0.095, darkMetal, 0, -0.14, -0.22, -0.18);
  addBox(smg, 0.072, 0.18, 0.092, gunSteel, 0, -0.32, -0.265, -0.32);
  // Red-dot optic on rail
  addBox(smg, 0.07, 0.02, 0.28, gunSteel, 0, 0.15, -0.08); // rail
  addBox(smg, 0.095, 0.085, 0.12, darkMetal, 0, 0.2, -0.04); // housing
  addBox(smg, 0.022, 0.022, 0.01, redDot, 0, 0.2, 0.025); // dot
  // Front iron ring & charging handle
  addBox(smg, 0.025, 0.085, 0.03, darkMetal, 0, 0.14, -0.58);
  addBox(smg, 0.09, 0.03, 0.03, chrome, -0.09, 0.1, -0.42);
  // Grip & folding stock struts
  addBox(smg, 0.105, 0.24, 0.13, polymer, 0, -0.15, 0.12, 0.24);
  addBox(smg, 0.025, 0.025, 0.34, gunSteel, -0.05, 0.07, 0.35);
  addBox(smg, 0.025, 0.025, 0.34, gunSteel, 0.05, 0.07, 0.35);
  // Hands
  addBox(smg, 0.15, 0.14, 0.19, glove, 0.02, -0.14, 0.14, 0.22);
  addBox(smg, 0.17, 0.14, 0.36, sleeve, 0.08, -0.25, 0.37, 0.3, -0.12);
  addBox(smg, 0.15, 0.13, 0.2, glove, -0.03, -0.04, -0.4, 0.05, 0.12);
  addBox(smg, 0.16, 0.14, 0.48, sleeve, -0.24, -0.21, -0.12, 0.25, 0.58);
  smg.visible = false;
  gunGroup.add(smg);

  // === M870 SHOTGUN ===
  const shotgun = new THREE.Group();
  // Receiver + ejection port
  addBox(shotgun, 0.16, 0.175, 0.48, darkMetal, 0, 0.06, -0.06);
  addBox(shotgun, 0.02, 0.065, 0.18, chrome, 0.082, 0.085, -0.06); // bolt
  // Long barrel + underbarrel mag tube + barrel clamp
  const sgBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.96, 8),
    gunSteel
  );
  sgBarrel.rotation.x = Math.PI / 2;
  sgBarrel.position.set(0, 0.11, -0.76);
  shotgun.add(sgBarrel);
  const sgTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.86, 8),
    darkMetal
  );
  sgTube.rotation.x = Math.PI / 2;
  sgTube.position.set(0, 0.015, -0.71);
  shotgun.add(sgTube);
  addBox(shotgun, 0.095, 0.16, 0.04, darkMetal, 0, 0.065, -0.96); // clamp
  addBox(shotgun, 0.025, 0.03, 0.025, brass, 0, 0.16, -1.2); // brass bead
  // Animated ribbed pump forend
  const pumpGroup = new THREE.Group();
  addBox(pumpGroup, 0.135, 0.115, 0.34, wood, 0, -0.005, -0.56);
  for (let i = 0; i < 5; i++) {
    addBox(pumpGroup, 0.145, 0.125, 0.022, woodDark, 0, -0.005, -0.44 - i * 0.06);
  }
  // Support hand moves with pump!
  addBox(pumpGroup, 0.155, 0.135, 0.2, glove, -0.01, -0.065, -0.56, 0.05, 0.15);
  addBox(pumpGroup, 0.165, 0.14, 0.56, sleeve, -0.24, -0.22, -0.22, 0.26, 0.54);
  shotgun.add(pumpGroup);
  // Wood stock & trigger guard
  addBox(shotgun, 0.13, 0.16, 0.42, wood, 0, -0.05, 0.34, -0.26);
  addBox(shotgun, 0.12, 0.2, 0.12, darkMetal, 0, -0.1, 0.52, -0.26); // buttpad
  addBox(shotgun, 0.04, 0.02, 0.15, darkMetal, 0, -0.06, 0.06);
  // Firing hand
  addBox(shotgun, 0.16, 0.15, 0.2, glove, 0.02, -0.12, 0.18, 0.18);
  addBox(shotgun, 0.17, 0.14, 0.36, sleeve, 0.08, -0.23, 0.41, 0.3, -0.12);
  shotgun.visible = false;
  gunGroup.add(shotgun);

  // Star-shaped muzzle flash
  const flash = new THREE.Group();
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffe478 });
  const flashCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const f1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), flashMat);
  const f2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), flashCoreMat);
  f1.scale.set(1.2, 1.2, 1.8);
  flash.add(f1, f2);
  flash.position.set(0, 0.09, -0.62);
  flash.visible = false;
  gunGroup.add(flash);

  const flashLight = new THREE.PointLight(0xffbe55, 0, 26);
  flashLight.position.set(0.1, 0.12, -1.0);
  gunGroup.add(flashLight);

  function setAppearance(weaponId) {
    pistol.visible = weaponId === 'pistol';
    smg.visible = weaponId === 'smg';
    shotgun.visible = weaponId === 'shotgun';
    if (weaponId === 'pistol') {
      flash.position.set(0, 0.09, -0.62);
      flash.scale.setScalar(0.95);
    } else if (weaponId === 'smg') {
      flash.position.set(0, 0.06, -0.92);
      flash.scale.setScalar(1.05);
    } else {
      flash.position.set(0, 0.11, -1.36);
      flash.scale.setScalar(1.55);
    }
  }

  const tierColors = [0x565e66, 0xffc824, 0x26e8ff, 0xff3bd4];
  function applyTierSkin(tier) {
    const c = tierColors[Math.min(tierColors.length - 1, Math.max(0, tier - 1))];
    slideMat.color.setHex(c);
  }

  function updateAnimations(state, bobPhase, dt) {
    // Smooth ADS transition (Right-Click hold)
    const targetAds = state.aiming && !state.reloading ? 1 : 0;
    state.adsBlend += (targetAds - state.adsBlend) * Math.min(1, dt * 14);
    const a = state.adsBlend;

    // Slide kickback for pistol
    if (state.slideKick > 0) state.slideKick = Math.max(0, state.slideKick - dt * 6.5);
    pSlide.position.z = state.slideKick * 0.14;

    // Pump action for shotgun
    if (state.pumpPhase > 0) {
      state.pumpPhase = Math.max(0, state.pumpPhase - dt * 2.6);
      const wave = Math.sin(state.pumpPhase * Math.PI);
      pumpGroup.position.z = wave * 0.19;
    } else {
      pumpGroup.position.z = 0;
    }

    // Recoil + bob + reload dip
    state.recoil = Math.max(0, state.recoil - dt * 6.5);
    const swayAmt = 1 - a * 0.85;
    const swayX = Math.cos(bobPhase * 0.5) * 0.022 * swayAmt;
    const swayY = Math.abs(Math.sin(bobPhase * 0.5)) * 0.022 * swayAmt;
    const reloadDip = state.reloading ? -0.26 : 0;
    const reloadRoll = state.reloading ? -0.35 : 0;

    // Calibrated ADS alignment per gun so sights sit center screen
    const adsY = state.active === 'smg' ? -0.20 : state.active === 'shotgun' ? -0.175 : -0.16;
    const adsZ = state.active === 'shotgun' ? -0.68 : -0.58;

    const hipX = 0.46 + swayX;
    const hipY = -0.4 - swayY + reloadDip;
    const hipZ = -0.78;

    gunGroup.position.set(
      hipX + (0 - hipX) * a,
      hipY + (adsY - hipY) * a,
      hipZ + (adsZ - hipZ) * a + state.recoil * (0.18 - a * 0.06)
    );
    gunGroup.rotation.set(
      state.recoil * (0.24 - a * 0.12) + (state.reloading ? -0.45 : 0),
      reloadRoll * 0.35,
      reloadRoll * 0.28
    );

    applyTierSkin((state.gunTiers && state.gunTiers[state.active]) || 1);
  }

  function setBlenderPistol(glb) {
    if (!glb) return;
    // Clear boxy placeholder pistol parts, keep the real Blender M92 mesh!
    while (pistol.children.length > 0) pistol.remove(pistol.children[0]);
    const model = glb.clone(true);
    model.scale.setScalar(1.38);
    model.position.set(0, -0.02, -0.14);
    pistol.add(model);
  }

  return { root, gunGroup, flash, flashLight, setAppearance, updateAnimations, setBlenderPistol };
}

export function getShopItems(state, kills = 0) {
  const u = state.upgrades;
  const gt = state.gunTiers || { pistol: 1, smg: 1, shotgun: 1 };
  const tierKills = (tier) => (tier === 1 ? 5 : tier === 2 ? 15 : 28 + (tier - 3) * 18);
  const tierCost = (base, tier) => Math.round(base * Math.pow(1.65, tier - 1));

  const items = [
    {
      id: 'smg',
      label: state.owned.smg ? 'MP-50 SMG (OWNED)' : 'MP-50 SMG',
      desc: 'Fast auto rifle · red-dot · 30 mag',
      cost: 180,
      owned: state.owned.smg,
      buy: () => {
        state.owned.smg = true;
        state.reserve.smg += 90;
        state.active = 'smg';
      },
    },
    {
      id: 'shotgun',
      label: state.owned.shotgun ? 'M870 SHOTGUN (OWNED)' : 'M870 SHOTGUN',
      desc: '6 pellets · pump-action wreck',
      cost: 280,
      owned: state.owned.shotgun,
      buy: () => {
        state.owned.shotgun = true;
        state.reserve.shotgun += 18;
        state.active = 'shotgun';
      },
    },
  ];

  // Per-gun evolution upgrades (unlocks with kills + coins!)
  for (const id of ['pistol', 'smg', 'shotgun']) {
    if (!state.owned[id]) continue;
    const t = gt[id] || 1;
    const reqKills = tierKills(t);
    const locked = kills < reqKills;
    items.push({
      id: `evo-${id}`,
      label: `UPGRADE ${WEAPON_DEFS[id].name.split(' ')[1]} → LV.${t + 1}`,
      desc: locked
        ? `Need ${reqKills} kills (you: ${kills}) · +35% dmg + new skin`
        : `+35% dmg · faster fire · bigger mag · new skin`,
      cost: tierCost(id === 'pistol' ? 120 : 165, t),
      owned: false,
      locked,
      buy: () => {
        state.gunTiers[id] = t + 1;
        state.mag[id] = getEffectiveWeapon(state, id).magSize;
      },
    });
  }

  items.push(
    {
      id: 'ammo',
      label: 'AMMO CRATE',
      desc: 'Refill reserve ammo (all owned)',
      cost: 45,
      owned: false,
      buy: () => {
        state.reserve.pistol += 48;
        if (state.owned.smg) state.reserve.smg += 90;
        if (state.owned.shotgun) state.reserve.shotgun += 18;
      },
    },
    {
      id: 'medkit',
      label: 'MEDKIT',
      desc: 'Restore +50 HP',
      cost: 55,
      owned: false,
      kind: 'heal',
      amount: 50,
    },
    {
      id: 'dmg',
      label: `DAMAGE LV.${u.damage + 1}`,
      desc: '+20% damage all guns',
      cost: 90 + u.damage * 65,
      owned: false,
      buy: () => {
        u.damage += 1;
      },
    },
    {
      id: 'firerate',
      label: `FIRE RATE LV.${u.fireRate + 1}`,
      desc: '+10% fire rate all guns',
      cost: 95 + u.fireRate * 70,
      owned: false,
      buy: () => {
        u.fireRate += 1;
      },
    },
    {
      id: 'mag',
      label: `MAG SIZE LV.${u.mag + 1}`,
      desc: '+20% magazine capacity',
      cost: 80 + u.mag * 55,
      owned: false,
      buy: () => {
        u.mag += 1;
        for (const id of ['pistol', 'smg', 'shotgun']) {
          state.mag[id] = getEffectiveWeapon(state, id).magSize;
        }
      },
    },
    {
      id: 'maxhp',
      label: `MAX HP LV.${u.maxHp + 1}`,
      desc: '+25 max HP + heal 25',
      cost: 85 + u.maxHp * 60,
      owned: false,
      kind: 'maxhp',
      amount: 25,
    },
    {
      id: 'speed',
      label: `MOVE SPEED LV.${u.speed + 1}`,
      desc: '+10% movement speed',
      cost: 75 + u.speed * 55,
      owned: false,
      buy: () => {
        u.speed += 1;
      },
    }
  );
  return items;
}
