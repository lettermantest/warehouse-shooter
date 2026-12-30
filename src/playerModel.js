import * as THREE from 'three';

function box(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

export function createPlayerModel() {
  const root = new THREE.Group();

  const jacket = new THREE.MeshStandardMaterial({ color: 0x1e88e5, roughness: 0.55 });
  const vest = new THREE.MeshStandardMaterial({ color: 0x1c2833, roughness: 0.65 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xffd21f, roughness: 0.45 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xf2c6a0, roughness: 0.7 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.8 });
  const boots = new THREE.MeshStandardMaterial({ color: 0x14191f, roughness: 0.75 });
  const visorMat = new THREE.MeshBasicMaterial({ color: 0x26f0ff });
  const glove = new THREE.MeshStandardMaterial({ color: 0x20262b, roughness: 0.7 });
  const gunBodyMat = new THREE.MeshStandardMaterial({
    color: 0x454e56,
    metalness: 0.65,
    roughness: 0.35,
  });
  const gunDark = new THREE.MeshStandardMaterial({ color: 0x1d2226, roughness: 0.5 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x824f24, roughness: 0.7 });

  // Legs + knee pads + boots
  for (const sx of [-0.52, 0.52]) {
    box(root, 0.68, 1.35, 0.72, pants, sx, 1.75, 0);
    box(root, 0.62, 1.15, 0.66, pants, sx, 0.78, 0);
    box(root, 0.52, 0.38, 0.22, accent, sx, 1.25, 0.38); // knee pad
    box(root, 0.74, 0.48, 1.08, boots, sx, 0.24, 0.16);
    box(root, 0.76, 0.12, 1.1, accent, sx, 0.08, 0.16); // sole stripe
  }

  // Torso + tactical vest + belt + backpack
  const torso = new THREE.Group();
  torso.position.y = 2.45;
  root.add(torso);

  box(torso, 1.75, 0.55, 1.05, pants, 0, 0.15, 0);
  box(torso, 1.9, 2.05, 1.18, jacket, 0, 1.35, 0);
  box(torso, 1.98, 1.65, 1.3, vest, 0, 1.32, 0);
  box(torso, 0.55, 0.42, 0.24, accent, -0.52, 1.15, 0.72); // pouch L
  box(torso, 0.55, 0.42, 0.24, accent, 0.52, 1.15, 0.72); // pouch R
  box(torso, 1.95, 0.22, 1.32, accent, 0, 0.42, 0); // belt
  // Glowing tactical backpack
  box(torso, 1.35, 1.55, 0.75, vest, 0, 1.35, -0.92);
  box(torso, 0.9, 0.26, 0.14, visorMat, 0, 1.8, -1.32);
  box(torso, 0.55, 0.55, 0.2, accent, 0, 1.05, -1.32);

  // Head + headset + visor shades + hair/cap
  const head = new THREE.Group();
  head.position.set(0, 2.55, 0);
  torso.add(head);
  box(head, 1.12, 1.12, 1.08, skin, 0, 0.58, 0);
  // Tactical cap
  box(head, 1.24, 0.42, 1.22, jacket, 0, 1.08, -0.02);
  box(head, 1.18, 0.12, 0.62, accent, 0, 0.96, 0.68); // brim
  // Glowing cyber sunglasses visor
  box(head, 1.08, 0.3, 0.2, visorMat, 0, 0.66, 0.54);
  // Headset ear cups + mic
  box(head, 0.18, 0.42, 0.42, accent, -0.64, 0.65, 0);
  box(head, 0.18, 0.42, 0.42, accent, 0.64, 0.65, 0);

  // Arms holding active weapon in heroic lobby pose
  const armR = new THREE.Group();
  armR.position.set(1.24, 2.08, 0.08);
  armR.rotation.set(-0.95, -0.22, -0.15);
  box(armR, 0.58, 1.25, 0.58, jacket, 0, -0.55, 0);
  box(armR, 0.54, 0.48, 0.54, glove, 0, -1.25, 0.05);
  torso.add(armR);

  const armL = new THREE.Group();
  armL.position.set(-1.24, 2.08, 0.08);
  armL.rotation.set(-0.78, 0.52, 0.22);
  box(armL, 0.58, 1.25, 0.58, jacket, 0, -0.55, 0);
  box(armL, 0.54, 0.48, 0.54, glove, 0, -1.25, 0.05);
  torso.add(armL);

  // Lobby Gun Holder
  const gunHolder = new THREE.Group();
  gunHolder.position.set(0.32, 1.4, 1.55);
  gunHolder.rotation.set(-0.08, 0.18, 0);
  torso.add(gunHolder);

  // 3 weapon previews matching in-game models
  const pistol = new THREE.Group();
  box(pistol, 0.24, 0.26, 0.95, gunBodyMat, 0, 0.16, 0);
  box(pistol, 0.2, 0.16, 0.85, gunDark, 0, 0.0, 0.05);
  box(pistol, 0.2, 0.46, 0.26, gunDark, 0, -0.22, -0.26, 0.2);
  gunHolder.add(pistol);

  const smg = new THREE.Group();
  box(smg, 0.28, 0.32, 1.35, gunBodyMat, 0, 0.16, 0);
  box(smg, 0.18, 0.18, 0.85, gunDark, 0, 0.16, 0.95);
  box(smg, 0.16, 0.62, 0.22, gunDark, 0, -0.24, 0.22, -0.2);
  box(smg, 0.22, 0.18, 0.32, visorMat, 0, 0.4, -0.05); // optic
  smg.visible = false;
  gunHolder.add(smg);

  const shotgun = new THREE.Group();
  box(shotgun, 0.3, 0.34, 1.1, gunBodyMat, 0, 0.14, 0);
  box(shotgun, 0.18, 0.18, 1.65, gunDark, 0, 0.22, 1.05);
  box(shotgun, 0.14, 0.14, 1.45, gunDark, 0, 0.04, 0.92);
  box(shotgun, 0.28, 0.26, 0.72, wood, 0, 0.04, 0.62); // pump
  box(shotgun, 0.24, 0.34, 0.85, wood, 0, -0.08, -0.78, -0.25); // stock
  shotgun.visible = false;
  gunHolder.add(shotgun);

  const tierColors = [0x454e56, 0xffc824, 0x26e8ff, 0xff3bd4];
  function setWeapon(id, tier = 1) {
    pistol.visible = id === 'pistol';
    smg.visible = id === 'smg';
    shotgun.visible = id === 'shotgun';
    const c = tierColors[Math.min(tierColors.length - 1, Math.max(0, tier - 1))];
    gunBodyMat.color.setHex(c);
  }

  function animate(time) {
    torso.position.y = 2.45 + Math.sin(time * 2.2) * 0.06;
    head.rotation.y = Math.sin(time * 0.9) * 0.16;
    gunHolder.rotation.z = Math.sin(time * 2.2) * 0.03;
  }

  return { root, setWeapon, animate };
}

export function createMerchantNPC() {
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: 0x16a085, roughness: 0.65 });
  const apron = new THREE.MeshStandardMaterial({ color: 0xf7e6b5, roughness: 0.75 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe6ae84, roughness: 0.7 });
  const cap = new THREE.MeshStandardMaterial({ color: 0xffb81c, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: 0.7 });
  const goggle = new THREE.MeshBasicMaterial({ color: 0x4dffaa });

  // Torso + apron + tool strap
  box(g, 2.2, 2.7, 1.35, coat, 0, 3.6, 0);
  box(g, 1.85, 2.35, 0.2, apron, 0, 3.35, 0.72);
  box(g, 2.25, 0.28, 1.4, dark, 0, 2.5, 0);
  // Head + goggles + beard + cap
  const head = new THREE.Group();
  head.position.set(0, 5.1, 0);
  box(head, 1.35, 1.35, 1.25, skin, 0, 0.65, 0);
  box(head, 1.2, 0.45, 0.45, dark, 0, 0.12, 0.58); // mustache/beard
  box(head, 1.42, 0.35, 0.25, dark, 0, 0.85, 0.62);
  box(head, 0.42, 0.26, 0.18, goggle, -0.34, 0.85, 0.74);
  box(head, 0.42, 0.26, 0.18, goggle, 0.34, 0.85, 0.74);
  box(head, 1.5, 0.45, 1.42, cap, 0, 1.38, 0);
  box(head, 1.42, 0.12, 0.68, cap, 0, 1.22, 0.78);
  g.add(head);

  // Arms (one waving cheerfully!)
  const armL = new THREE.Group();
  armL.position.set(-1.35, 4.5, 0);
  box(armL, 0.65, 1.85, 0.65, coat, 0, -0.75, 0);
  box(armL, 0.6, 0.52, 0.6, skin, 0, -1.75, 0);
  g.add(armL);

  const armR = new THREE.Group();
  armR.position.set(1.35, 4.5, 0);
  box(armR, 0.65, 1.85, 0.65, coat, 0, -0.75, 0);
  box(armR, 0.6, 0.52, 0.6, skin, 0, -1.75, 0);
  armR.rotation.z = 2.4;
  g.add(armR);

  // Legs
  box(g, 0.8, 2.2, 0.85, dark, -0.55, 1.1, 0);
  box(g, 0.8, 2.2, 0.85, dark, 0.55, 1.1, 0);

  return { group: g, head, armR };
}
