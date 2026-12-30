import * as THREE from 'three';

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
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
  const floor = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#33383b';
    ctx.fillRect(0, 0, w, h);
    // Subtle checkerboard slab tone shift
    ctx.fillStyle = '#383e42';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillRect(64, 64, 64, 64);
    // Expansion joints
    ctx.fillStyle = '#1b1f21';
    ctx.fillRect(0, 0, w, 3);
    ctx.fillRect(0, 64, w, 2);
    ctx.fillRect(0, 0, 3, h);
    ctx.fillRect(64, 0, 2, h);
    // Specular edge bevel
    ctx.fillStyle = 'rgba(130, 150, 155, 0.22)';
    ctx.fillRect(3, 3, w - 3, 2);
    ctx.fillRect(3, 66, w - 3, 2);
    // Oil stains & tire scuffs
    ctx.fillStyle = 'rgba(14, 16, 15, 0.42)';
    ctx.fillRect(16, 22, 24, 18);
    ctx.fillRect(76, 82, 30, 22);
    ctx.fillStyle = 'rgba(26, 22, 16, 0.35)';
    ctx.fillRect(42, 10, 4, 108);
    ctx.fillRect(48, 10, 4, 108);
    // Cracks
    ctx.strokeStyle = '#1e2224';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(90, 10);
    ctx.lineTo(84, 28);
    ctx.lineTo(94, 46);
    ctx.stroke();
    noise(ctx, w, h, 30, 11);
  });

  const wall = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#42494d';
    ctx.fillRect(0, 0, w, h);
    // Corrugated steel ribs with strong shading
    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = '#5c666b';
      ctx.fillRect(x, 0, 2, h);
      ctx.fillStyle = '#485054';
      ctx.fillRect(x + 2, 0, 2, h);
      ctx.fillStyle = '#2b3033';
      ctx.fillRect(x + 4, 0, 2, h);
      ctx.fillStyle = '#383e42';
      ctx.fillRect(x + 6, 0, 2, h);
    }
    // Lower concrete kickplate
    ctx.fillStyle = '#3a3d3b';
    ctx.fillRect(0, h - 24, w, 24);
    ctx.fillStyle = '#d49a1e';
    ctx.fillRect(0, h - 28, w, 4);
    // Rust drips
    ctx.fillStyle = 'rgba(110, 56, 28, 0.52)';
    ctx.fillRect(10, 0, 6, 26);
    ctx.fillRect(58, 0, 8, 36);
    ctx.fillRect(96, 62, 6, 38);
    // Riveted horizontal band
    ctx.fillStyle = '#1d2123';
    ctx.fillRect(0, 60, w, 4);
    ctx.fillStyle = '#737d82';
    for (let x = 6; x < w; x += 16) {
      ctx.fillRect(x, 61, 2, 2);
    }
    // Stencil
    ctx.fillStyle = 'rgba(218, 210, 175, 0.55)';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('BAY-07', 12, 46);
    noise(ctx, w, h, 26, 23);
  });

  const ceiling = makeCanvas(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#1a1f22';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#262d31';
    for (let y = 0; y < h; y += 16) {
      ctx.fillRect(0, y, w, 4);
    }
    ctx.fillStyle = '#121618';
    for (let x = 0; x < w; x += 32) {
      ctx.fillRect(x, 0, 4, h);
    }
    noise(ctx, w, h, 18, 37);
  });

  const crate = makeCanvas(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#996a39';
    ctx.fillRect(0, 0, w, h);
    // Wood planks with subtle shade variation
    const plankColors = ['#8c6032', '#9e6f3d', '#82572c', '#956636'];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = plankColors[i % plankColors.length];
      ctx.fillRect(0, i * 8, w, 7);
      ctx.fillStyle = '#4d3217';
      ctx.fillRect(0, i * 8 + 7, w, 1);
    }
    // Diagonal brace
    ctx.strokeStyle = '#b0804b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(6, 6);
    ctx.lineTo(w - 6, h - 6);
    ctx.stroke();
    ctx.strokeStyle = '#5c3c1c';
    ctx.lineWidth = 1;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    // Frame border
    ctx.strokeStyle = '#63401f';
    ctx.lineWidth = 7;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    // Corner nails
    ctx.fillStyle = '#2b2016';
    for (const [nx, ny] of [[6, 6], [w - 8, 6], [6, h - 8], [w - 8, h - 8]]) {
      ctx.fillRect(nx, ny, 3, 3);
    }
    // Cargo stencil
    ctx.fillStyle = 'rgba(26, 18, 12, 0.72)';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('FRAGILE', 11, 24);
    ctx.fillText('↑↑', 25, 48);
    noise(ctx, w, h, 26, 51);
  });

  const rack = makeCanvas(32, 32, (ctx, w, h) => {
    ctx.fillStyle = '#224a6b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#336c99';
    ctx.fillRect(2, 2, w - 4, 6);
    ctx.fillStyle = '#d96923';
    ctx.fillRect(0, h - 8, w, 6);
    ctx.fillStyle = '#122738';
    for (let y = 10; y < h - 8; y += 6) {
      ctx.fillRect(4, y, 4, 3);
      ctx.fillRect(w - 8, y, 4, 3);
    }
    noise(ctx, w, h, 20, 67);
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

  const barrel = makeCanvas(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#9e2620';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c2362d';
    ctx.fillRect(0, 18, w, 28);
    // White warning band
    ctx.fillStyle = '#dfd8c3';
    ctx.fillRect(0, 26, w, 12);
    ctx.fillStyle = '#1f1916';
    ctx.fillRect(10, 29, 8, 6);
    ctx.fillRect(28, 29, 8, 6);
    ctx.fillRect(46, 29, 8, 6);
    // Steel ribs
    ctx.fillStyle = '#2e100d';
    ctx.fillRect(0, 0, w, 5);
    ctx.fillRect(0, 16, w, 4);
    ctx.fillRect(0, 44, w, 4);
    ctx.fillRect(0, h - 5, w, 5);
    // Highlight
    ctx.fillStyle = 'rgba(255, 190, 150, 0.16)';
    ctx.fillRect(14, 0, 8, h);
    noise(ctx, w, h, 26, 89);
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
  };
}
