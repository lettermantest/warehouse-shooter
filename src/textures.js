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
  const floor = makeCanvas(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#3a3d3f';
    ctx.fillRect(0, 0, w, h);
    // Tile seams
    ctx.strokeStyle = '#25282a';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    // Grime blotch
    ctx.fillStyle = 'rgba(20, 22, 18, 0.35)';
    ctx.fillRect(10, 14, 14, 10);
    ctx.fillRect(38, 42, 16, 12);
    noise(ctx, w, h, 26, 11);
  });

  const wall = makeCanvas(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#474c4f';
    ctx.fillRect(0, 0, w, h);
    // Corrugated ribs
    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = '#585e62';
      ctx.fillRect(x, 0, 3, h);
      ctx.fillStyle = '#34383b';
      ctx.fillRect(x + 4, 0, 2, h);
    }
    // Lower rust band
    ctx.fillStyle = 'rgba(84, 52, 34, 0.5)';
    ctx.fillRect(0, h - 14, w, 14);
    // Horizontal seam
    ctx.fillStyle = '#242729';
    ctx.fillRect(0, h / 2, w, 2);
    noise(ctx, w, h, 22, 23);
  });

  const ceiling = makeCanvas(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#222628';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2e3336';
    for (let y = 0; y < h; y += 16) {
      ctx.fillRect(0, y, w, 4);
    }
    ctx.fillStyle = '#191c1e';
    for (let x = 0; x < w; x += 32) {
      ctx.fillRect(x, 0, 3, h);
    }
    noise(ctx, w, h, 16, 37);
  });

  const crate = makeCanvas(32, 32, (ctx, w, h) => {
    ctx.fillStyle = '#8b6238';
    ctx.fillRect(0, 0, w, h);
    // Planks
    ctx.fillStyle = '#6e4b28';
    for (let y = 0; y < h; y += 8) {
      ctx.fillRect(0, y, w, 1);
    }
    // Diagonal brace
    ctx.strokeStyle = '#9f7446';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.lineTo(w - 4, h - 4);
    ctx.stroke();
    // Outer frame
    ctx.strokeStyle = '#5c3c1e';
    ctx.lineWidth = 4;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    noise(ctx, w, h, 24, 51);
  });

  const rack = makeCanvas(32, 32, (ctx, w, h) => {
    ctx.fillStyle = '#2b4a62';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3c6787';
    ctx.fillRect(2, 2, w - 4, 6);
    ctx.fillStyle = '#1a2e3d';
    for (let y = 10; y < h; y += 6) {
      ctx.fillRect(4, y, 4, 3);
      ctx.fillRect(w - 8, y, 4, 3);
    }
    noise(ctx, w, h, 18, 67);
  });

  const hazard = makeCanvas(64, 16, (ctx, w, h) => {
    ctx.fillStyle = '#d4a11c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1b1b1b';
    for (let x = -h; x < w + h; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 8, h);
      ctx.lineTo(x + 8 + h, 0);
      ctx.lineTo(x + h, 0);
      ctx.closePath();
      ctx.fill();
    }
    noise(ctx, w, h, 16, 73);
  });

  const barrel = makeCanvas(32, 32, (ctx, w, h) => {
    ctx.fillStyle = '#8e2d24';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#a83c30';
    ctx.fillRect(0, 10, w, 12);
    ctx.fillStyle = '#3a1410';
    ctx.fillRect(0, 0, w, 3);
    ctx.fillRect(0, 9, w, 2);
    ctx.fillRect(0, 21, w, 2);
    ctx.fillRect(0, h - 3, w, 3);
    noise(ctx, w, h, 24, 89);
  });

  const shopSign = makeCanvas(128, 32, (ctx, w, h) => {
    ctx.fillStyle = '#0c1f14';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3cff7e';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#4bff8c';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHOP [E]', w / 2, h / 2 + 1);
  });
  shopSign.wrapS = THREE.ClampToEdgeWrapping;
  shopSign.wrapT = THREE.ClampToEdgeWrapping;

  const shopCounter = makeCanvas(64, 32, (ctx, w, h) => {
    ctx.fillStyle = '#1e3528';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2d523c';
    ctx.fillRect(2, 2, w - 4, 8);
    ctx.fillStyle = '#d4a11c';
    ctx.fillRect(0, h - 6, w, 6);
    ctx.fillStyle = '#1b1b1b';
    for (let x = 0; x < w; x += 12) {
      ctx.fillRect(x, h - 6, 5, 6);
    }
    noise(ctx, w, h, 18, 97);
  });

  const concretePillar = makeCanvas(32, 64, (ctx, w, h) => {
    ctx.fillStyle = '#5c6062';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d4a11c';
    ctx.fillRect(0, h - 18, w, 10);
    ctx.fillStyle = '#1b1b1b';
    for (let x = 0; x < w; x += 8) {
      ctx.fillRect(x, h - 18, 4, 10);
    }
    ctx.fillStyle = '#3c3f41';
    ctx.fillRect(0, h - 8, w, 8);
    noise(ctx, w, h, 24, 109);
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
