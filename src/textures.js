import * as THREE from 'three';

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function noise(ctx, w, h, amt, seed = 1) {
  let s = seed >>> 0;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amt;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

export function createTextures() {
  const floor = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6c767d';
    ctx.fillRect(0, 0, w, h);
    // Subtle slab tone shift
    ctx.fillStyle = '#758087';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillRect(128, 128, 128, 128);
    // Expansion joints
    ctx.fillStyle = '#3d454a';
    ctx.fillRect(0, 0, w, 4);
    ctx.fillRect(0, 128, w, 4);
    ctx.fillRect(0, 0, 4, h);
    ctx.fillRect(128, 0, 4, h);
    // Light bevel highlights
    ctx.fillStyle = 'rgba(215, 230, 238, 0.25)';
    ctx.fillRect(4, 4, w - 4, 3);
    ctx.fillRect(4, 132, w - 4, 3);
    // Faint tire scuffs & stains
    ctx.fillStyle = 'rgba(42, 48, 50, 0.22)';
    ctx.fillRect(34, 44, 44, 34);
    ctx.fillRect(150, 166, 56, 40);
    ctx.fillStyle = 'rgba(55, 50, 44, 0.2)';
    ctx.fillRect(84, 10, 6, 230);
    ctx.fillRect(96, 10, 6, 230);
    noise(ctx, w, h, 18, 11);
  });

  const wall = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5c7585';
    ctx.fillRect(0, 0, w, h);
    // Vibrant industrial steel ribs
    for (let x = 0; x < w; x += 16) {
      ctx.fillStyle = '#7896a8';
      ctx.fillRect(x, 0, 4, h);
      ctx.fillStyle = '#607b8c';
      ctx.fillRect(x + 4, 0, 4, h);
      ctx.fillStyle = '#3d505c';
      ctx.fillRect(x + 8, 0, 4, h);
      ctx.fillStyle = '#4e6573';
      ctx.fillRect(x + 12, 0, 4, h);
    }
    // Concrete kickplate + vibrant safety yellow stripe
    ctx.fillStyle = '#6b7073';
    ctx.fillRect(0, h - 48, w, 48);
    ctx.fillStyle = '#f5be18';
    ctx.fillRect(0, h - 56, w, 8);
    // Orange rust streaks
    ctx.fillStyle = 'rgba(155, 74, 32, 0.34)';
    ctx.fillRect(20, 0, 10, 52);
    ctx.fillRect(116, 0, 12, 68);
    ctx.fillRect(192, 124, 10, 72);
    // Riveted band
    ctx.fillStyle = '#2d3b44';
    ctx.fillRect(0, 120, w, 6);
    ctx.fillStyle = '#9bb8c9';
    for (let x = 10; x < w; x += 32) {
      ctx.fillRect(x, 122, 4, 3);
    }
    // Crisp stencil
    ctx.fillStyle = 'rgba(248, 240, 210, 0.78)';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('BAY-07', 24, 92);
    noise(ctx, w, h, 14, 23);
  });

  const ceiling = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#3a464f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#4c5c66';
    for (let y = 0; y < h; y += 32) {
      ctx.fillRect(0, y, w, 8);
    }
    ctx.fillStyle = '#2c363d';
    for (let x = 0; x < w; x += 64) {
      ctx.fillRect(x, 0, 6, h);
    }
    noise(ctx, w, h, 12, 37);
  });

  const crate = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#cf8c3c';
    ctx.fillRect(0, 0, w, h);
    const plankColors = ['#c48032', '#d99643', '#ba772b', '#cc8939'];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = plankColors[i % plankColors.length];
      ctx.fillRect(0, i * 16, w, 14);
      ctx.fillStyle = '#6e4519';
      ctx.fillRect(0, i * 16 + 14, w, 2);
    }
    ctx.strokeStyle = '#e0a252';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(12, 12);
    ctx.lineTo(w - 12, h - 12);
    ctx.stroke();
    ctx.strokeStyle = '#7a4d1e';
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#2b2016';
    for (const [nx, ny] of [[12, 12], [w - 16, 12], [12, h - 16], [w - 16, h - 16]]) {
      ctx.fillRect(nx, ny, 5, 5);
    }
    ctx.fillStyle = 'rgba(32, 18, 8, 0.78)';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('FRAGILE', 24, 48);
    ctx.fillText('↑↑', 48, 96);
    noise(ctx, w, h, 16, 51);
  });

  const rack = makeCanvas(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#1f6aa5';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#338dd1';
    ctx.fillRect(4, 4, w - 8, 12);
    ctx.fillStyle = '#f57620';
    ctx.fillRect(0, h - 14, w, 10);
    ctx.fillStyle = '#143c5e';
    for (let y = 20; y < h - 16; y += 12) {
      ctx.fillRect(8, y, 8, 6);
      ctx.fillRect(w - 16, y, 8, 6);
    }
    noise(ctx, w, h, 14, 67);
  });

  const hazard = makeCanvas(64, 16, (ctx, w, h) => {
    ctx.fillStyle = '#e3a617';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#171717';
    for (let x = -h; x < w + h; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 8, h);
      ctx.lineTo(x + 8 + h, 0);
      ctx.lineTo(x + h, 0);
      ctx.closePath();
      ctx.fill();
    }
    // Scuffs
    ctx.fillStyle = 'rgba(30, 30, 30, 0.32)';
    ctx.fillRect(10, 4, 14, 5);
    ctx.fillRect(42, 8, 10, 6);
    noise(ctx, w, h, 22, 73);
  });

  const barrel = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d93226';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f24b3d';
    ctx.fillRect(0, 36, w, 56);
    // Crisp white hazard band
    ctx.fillStyle = '#f5f0e0';
    ctx.fillRect(0, 52, w, 24);
    ctx.fillStyle = '#1f1916';
    ctx.fillRect(18, 58, 16, 12);
    ctx.fillRect(54, 58, 16, 12);
    ctx.fillRect(90, 58, 16, 12);
    ctx.fillStyle = '#471510';
    ctx.fillRect(0, 0, w, 8);
    ctx.fillRect(0, 32, w, 6);
    ctx.fillRect(0, 88, w, 6);
    ctx.fillRect(0, h - 8, w, 8);
    noise(ctx, w, h, 14, 89);
  });

  const shopSign = makeCanvas(128, 32, (ctx, w, h) => {
    ctx.fillStyle = '#071c10';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#4bff8c';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.strokeStyle = '#1f8f47';
    ctx.lineWidth = 1;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#6bffa3';
    ctx.font = 'bold 19px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHOP [E]', w / 2, h / 2 + 1);
  });
  shopSign.wrapS = THREE.ClampToEdgeWrapping;
  shopSign.wrapT = THREE.ClampToEdgeWrapping;

  const shopCounter = makeCanvas(64, 32, (ctx, w, h) => {
    ctx.fillStyle = '#163022';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#254f38';
    ctx.fillRect(2, 2, w - 4, 8);
    // Security grate lines
    ctx.fillStyle = '#0d1f15';
    for (let x = 4; x < w; x += 6) ctx.fillRect(x, 12, 2, 12);
    ctx.fillStyle = '#e0a619';
    ctx.fillRect(0, h - 6, w, 6);
    ctx.fillStyle = '#181818';
    for (let x = 0; x < w; x += 12) ctx.fillRect(x, h - 6, 5, 6);
    noise(ctx, w, h, 18, 97);
  });

  const concretePillar = makeCanvas(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#53585c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#656c70';
    ctx.fillRect(0, 0, 8, h);
    ctx.fillStyle = '#363b3e';
    ctx.fillRect(w - 8, 0, 8, h);
    ctx.fillStyle = '#e3a617';
    ctx.fillRect(0, h - 36, w, 18);
    ctx.fillStyle = '#1a1a1a';
    for (let x = -18; x < w + 18; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, h - 18);
      ctx.lineTo(x + 8, h - 18);
      ctx.lineTo(x + 16, h - 36);
      ctx.lineTo(x + 8, h - 36);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#2b2f31';
    ctx.fillRect(0, h - 18, w, 18);
    noise(ctx, w, h, 28, 109);
  });

  const blood = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Main organic crimson puddle + splatter droplets
    let s = 4242;
    const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    ctx.fillStyle = '#8a0303';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 34, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 28; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 14 + rand() * 44;
      const r = 3 + rand() * 14;
      ctx.fillStyle = rand() > 0.35 ? '#a30808' : '#5e0202';
      ctx.beginPath();
      ctx.ellipse(
        w / 2 + Math.cos(ang) * dist,
        h / 2 + Math.sin(ang) * dist,
        r,
        r * (0.6 + rand() * 0.5),
        ang,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    // Wet glossy highlight specks
    ctx.fillStyle = 'rgba(220, 40, 40, 0.35)';
    ctx.beginPath();
    ctx.ellipse(w / 2 - 8, h / 2 - 8, 9, 5, -0.4, 0, Math.PI * 2);
    ctx.fill();
  });
  blood.wrapS = THREE.ClampToEdgeWrapping;
  blood.wrapT = THREE.ClampToEdgeWrapping;

  return {
    floor,
    wall,
    ceiling,
    crate,
    rack,
    hazard,
    barrel,
    shopSign,
    shopCounter,
    concretePillar,
    blood,
  };
}
