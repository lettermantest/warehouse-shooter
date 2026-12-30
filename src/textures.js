import * as THREE from 'three';

function makeCanvas(w, h, draw, clamp = false) {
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
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  return tex;
}

export function createTextures() {
  const floor = makeCanvas(256, 256, (ctx, w, h) => {
    // Clean, playful, bright painted industrial floor
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#8ba3b5');
    grad.addColorStop(1, '#7993a8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillRect(128, 128, 128, 128);

    // Subtle crisp expansion joints
    ctx.strokeStyle = '#536c7f';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, h);
    ctx.moveTo(0, 128);
    ctx.lineTo(w, 128);
    ctx.stroke();

    // Soft glossy reflection streaks
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(14, 14, 96, 8);
    ctx.fillRect(142, 142, 96, 8);
  });

  const wall = makeCanvas(256, 256, (ctx, w, h) => {
    // Vibrant teal-blue corrugated siding with warm yellow & coral trim
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#2e86ab');
    bg.addColorStop(0.7, '#266d8e');
    bg.addColorStop(1, '#205570');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (let x = 0; x < w; x += 24) {
      const rib = ctx.createLinearGradient(x, 0, x + 24, 0);
      rib.addColorStop(0, 'rgba(255,255,255,0.22)');
      rib.addColorStop(0.35, 'rgba(255,255,255,0.04)');
      rib.addColorStop(0.7, 'rgba(0,0,0,0.18)');
      rib.addColorStop(1, 'rgba(0,0,0,0.05)');
      ctx.fillStyle = rib;
      ctx.fillRect(x, 0, 24, h);
    }

    // Playful bold lower stripe band
    ctx.fillStyle = '#384e5e';
    ctx.fillRect(0, h - 58, w, 58);
    ctx.fillStyle = '#ffcc29';
    ctx.fillRect(0, h - 70, w, 12);
    ctx.fillStyle = '#ff6f59';
    ctx.fillRect(0, h - 78, w, 8);

    // Clean stencil
    ctx.fillStyle = 'rgba(255, 250, 224, 0.9)';
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillText('SECTOR 07', 22, 92);
  });

  const ceiling = makeCanvas(256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#446d87');
    grad.addColorStop(1, '#36586e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    for (let y = 0; y < h; y += 32) ctx.fillRect(0, y, w, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    for (let x = 0; x < w; x += 64) ctx.fillRect(x, 0, 6, h);
  });

  const crate = makeCanvas(256, 256, (ctx, w, h) => {
    // Rich sunny orange-honey shipping crate
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#f5a642');
    grad.addColorStop(1, '#d97a26');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(90,40,5,0.08)';
      ctx.fillRect(0, i * 42, w, 40);
      ctx.fillStyle = '#8c4814';
      ctx.fillRect(0, i * 42 + 40, w, 2);
    }

    ctx.strokeStyle = '#ffbe61';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(22, 22);
    ctx.lineTo(w - 22, h - 22);
    ctx.stroke();

    ctx.strokeStyle = '#8c4814';
    ctx.lineWidth = 20;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Bold playful shipping icon
    ctx.fillStyle = '#4a2206';
    ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
    ctx.fillText('CARGO', 76, 138);
  });

  const rack = makeCanvas(128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#2e86ff');
    grad.addColorStop(1, '#1854b8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff7b29';
    ctx.fillRect(0, h - 24, w, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(8, 8, w - 16, 14);
  });

  const hazard = makeCanvas(128, 32, (ctx, w, h) => {
    ctx.fillStyle = '#ffd21f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1f2833';
    for (let x = -h; x < w + h; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 16, h);
      ctx.lineTo(x + 16 + h, 0);
      ctx.lineTo(x + h, 0);
      ctx.closePath();
      ctx.fill();
    }
  });

  const barrel = makeCanvas(128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#ff3355');
    grad.addColorStop(0.5, '#ff5c72');
    grad.addColorStop(1, '#c9183b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#fff9eb';
    ctx.fillRect(0, 48, w, 30);
    ctx.fillStyle = '#241b21';
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
    ctx.fillText('BOOM', 34, 69);

    ctx.fillStyle = '#6e1023';
    ctx.fillRect(0, 0, w, 8);
    ctx.fillRect(0, 34, w, 6);
    ctx.fillRect(0, 88, w, 6);
    ctx.fillRect(0, h - 8, w, 8);
  });

  const shopSign = makeCanvas(256, 64, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#093829');
    grad.addColorStop(1, '#0e5c42');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#38ff9c';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#7affbf';
    ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHOP  [E]', w / 2, h / 2 + 2);
  }, true);

  const shopCounter = makeCanvas(128, 64, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1fa67a');
    grad.addColorStop(1, '#0e664b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffd21f';
    ctx.fillRect(0, h - 12, w, 12);
    ctx.fillStyle = '#142620';
    for (let x = 0; x < w; x += 24) ctx.fillRect(x, h - 12, 10, 12);
  });

  const concretePillar = makeCanvas(128, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#8ba0ad');
    grad.addColorStop(0.5, '#aec2cf');
    grad.addColorStop(1, '#687d8a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#ffd21f';
    ctx.fillRect(0, h - 72, w, 34);
    ctx.fillStyle = '#1e272e';
    for (let x = -34; x < w + 34; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, h - 38);
      ctx.lineTo(x + 16, h - 38);
      ctx.lineTo(x + 32, h - 72);
      ctx.lineTo(x + 16, h - 72);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#40515c';
    ctx.fillRect(0, h - 38, w, 38);
  });

  const blood = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    let s = 4242;
    const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    ctx.fillStyle = '#b30710';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 34, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 28; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 14 + rand() * 44;
      const r = 3 + rand() * 14;
      ctx.fillStyle = rand() > 0.35 ? '#d4131c' : '#780308';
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
    ctx.fillStyle = 'rgba(255, 80, 90, 0.42)';
    ctx.beginPath();
    ctx.ellipse(w / 2 - 8, h / 2 - 8, 9, 5, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }, true);

  const mold = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    let s = 777;
    const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    // Fuzzy layered teal, chartreuse & violet mold blooms
    const colors = [
      'rgba(48, 168, 96, 0.72)',
      'rgba(138, 214, 52, 0.68)',
      'rgba(130, 72, 184, 0.52)',
      'rgba(34, 122, 94, 0.75)',
    ];
    for (let i = 0; i < 34; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = rand() * 40;
      const r = 6 + rand() * 18;
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      ctx.beginPath();
      ctx.arc(w / 2 + Math.cos(ang) * dist, h / 2 + Math.sin(ang) * dist, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bright spore dots
    for (let i = 0; i < 24; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = rand() * 44;
      ctx.fillStyle = rand() > 0.5 ? '#e2ff59' : '#ff7de8';
      ctx.beginPath();
      ctx.arc(w / 2 + Math.cos(ang) * dist, h / 2 + Math.sin(ang) * dist, 1.5 + rand() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, true);

  const slime = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    let s = 9991;
    const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    // Glossy radioactive lime ooze puddle
    ctx.fillStyle = 'rgba(116, 240, 38, 0.82)';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, 38, 30, 0.2, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 16; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 20 + rand() * 32;
      ctx.beginPath();
      ctx.ellipse(w / 2 + Math.cos(ang) * dist, h / 2 + Math.sin(ang) * dist, 8 + rand() * 14, 6 + rand() * 10, ang, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bubbles & glossy highlights
    for (let i = 0; i < 10; i++) {
      const bx = 36 + rand() * 56;
      const by = 36 + rand() * 56;
      const br = 3 + rand() * 6;
      ctx.fillStyle = 'rgba(220, 255, 130, 0.78)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }, true);

  const aoShadow = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(8, 22, 34, 0.52)');
    g.addColorStop(0.55, 'rgba(8, 22, 34, 0.22)');
    g.addColorStop(1, 'rgba(8, 22, 34, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, true);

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
    mold,
    slime,
    aoShadow,
  };
}
