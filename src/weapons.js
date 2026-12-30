import * as THREE from 'three';

export const WEAPON_DEFS = {
  pistol: {
    id: 'pistol',
    name: 'M92 PISTOL',
    damage: 20,
    fireRate: 0.22,
    reloadTime: 1.05,
    magSize: 12,
    spread: 0.012,
    pellets: 1,
    range: 140,
    auto: false,
    color: 0x454b52,
    barrelLen: 0.65,
    cost: 0,
  },
  smg: {
    id: 'smg',
    name: 'MP-50 SMG',
    damage: 14,
    fireRate: 0.085,
    reloadTime: 1.25,
    magSize: 30,
    spread: 0.032,
    pellets: 1,
    range: 120,
    auto: true,
    color: 0x383e45,
    barrelLen: 0.95,
    cost: 180,
  },
  shotgun: {
    id: 'shotgun',
    name: 'M870 SHOTGUN',
    damage: 15,
    fireRate: 0.68,
    reloadTime: 1.45,
    magSize: 6,
    spread: 0.075,
    pellets: 6,
    range: 65,
    auto: false,
    color: 0x5c3e26,
    barrelLen: 1.15,
    cost: 280,
  },
};

export function createWeaponState() {
  return {
    owned: { pistol: true, smg: false, shotgun: false },
    active: 'pistol',
    mag: { pistol: 12, smg: 30, shotgun: 6 },
    reserve: { pistol: 96, smg: 120, shotgun: 24 },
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
    muzzleTimer: 0,
  };
}

export function getEffectiveWeapon(state, id = state.active) {
  const base = WEAPON_DEFS[id];
  return {
    ...base,
    damage: Math.round(base.damage * (1 + state.upgrades.damage * 0.2)),
    fireRate: Math.max(0.045, base.fireRate * Math.pow(0.9, state.upgrades.fireRate)),
    magSize: base.magSize + Math.round(base.magSize * 0.2 * state.upgrades.mag),
  };
}

export function buildViewmodel() {
  const root = new THREE.Group();
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.55, -0.46, -0.95);
  root.add(gunGroup);

  const metal = new THREE.MeshLambertMaterial({ color: 0x454b52 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x222629 });
  const wood = new THREE.MeshLambertMaterial({ color: 0x6e4a2b });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.62), metal);
  gunGroup.add(body);

  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.55), dark);
  barrel.position.set(0, 0.05, -0.45);
  gunGroup.add(barrel);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.18), wood);
  grip.position.set(0, -0.18, 0.18);
  grip.rotation.x = 0.25;
  gunGroup.add(grip);

  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.12), dark);
  mag.position.set(0, -0.2, -0.14);
  mag.visible = false;
  gunGroup.add(mag);

  const flash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe478 })
  );
  flash.position.set(0, 0.06, -0.92);
  flash.visible = false;
  gunGroup.add(flash);

  const flashLight = new THREE.PointLight(0xffcb66, 0, 18);
  flashLight.position.set(0.2, 0.1, -1.2);
  gunGroup.add(flashLight);

  function setAppearance(weaponId) {
    if (weaponId === 'pistol') {
      body.scale.set(0.95, 0.9, 0.85);
      barrel.scale.set(0.9, 0.9, 0.65);
      barrel.position.z = -0.35;
      body.material = metal;
      mag.visible = false;
      flash.position.z = -0.68;
    } else if (weaponId === 'smg') {
      body.scale.set(1.0, 1.05, 1.15);
      barrel.scale.set(0.95, 0.95, 1.05);
      barrel.position.z = -0.55;
      body.material = dark;
      mag.visible = true;
      flash.position.z = -0.98;
    } else {
      body.scale.set(1.15, 1.1, 1.3);
      barrel.scale.set(1.25, 1.25, 1.45);
      barrel.position.z = -0.7;
      body.material = wood;
      mag.visible = false;
      flash.position.z = -1.25;
    }
  }

  return { root, gunGroup, flash, flashLight, setAppearance };
}

export function getShopItems(state) {
  const u = state.upgrades;
  return [
    {
      id: 'smg',
      label: state.owned.smg ? 'MP-50 SMG (OWNED)' : 'MP-50 SMG',
      desc: 'Fast auto rifle · 30 mag',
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
      desc: '6 pellets · close-range wreck',
      cost: 280,
      owned: state.owned.shotgun,
      buy: () => {
        state.owned.shotgun = true;
        state.reserve.shotgun += 18;
        state.active = 'shotgun';
      },
    },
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
    },
  ];
}
