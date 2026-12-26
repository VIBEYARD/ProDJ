function canvasTexture(draw, width = 512, height = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  return canvas;
}

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function noise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const a = hash(xi * 57 + yi * 131);
  const b = hash((xi + 1) * 57 + yi * 131);
  const c = hash(xi * 57 + (yi + 1) * 131);
  const d = hash((xi + 1) * 57 + (yi + 1) * 131);
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 5; i += 1) {
    value += noise(x * freq, y * freq) * amp;
    amp *= 0.5;
    freq *= 2;
  }
  return value;
}

export function normalFromHeight(heightCanvas, strength = 2.4) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  const image = ctx.createImageData(w, h);
  const sample = (x, y) => src[((y + h) % h) * w * 4 + ((x + w) % w) * 4] / 255;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nz = 1;
      const len = Math.hypot(dx, dy, nz) || 1;
      const i = (y * w + x) * 4;
      image.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      image.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      image.data[i + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return out;
}

function greyCanvas(width, height, paint) {
  return canvasTexture((ctx, w, h) => {
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const v = Math.max(0, Math.min(255, paint(x, y, w, h)));
        const i = (y * w + x) * 4;
        image.data[i] = v;
        image.data[i + 1] = v;
        image.data[i + 2] = v;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }, width, height);
}

export function brickMaps() {
  const size = 1024;
  const height = greyCanvas(size, size, (x, y) => {
    const bw = 128;
    const bh = 52;
    const row = Math.floor(y / bh);
    const ox = row % 2 ? bw / 2 : 0;
    const lx = (x + ox) % bw;
    const ly = y % bh;
    const mortar = lx < 7 || ly < 6;
    const grit = fbm(x * 0.04, y * 0.04) * 40;
    return mortar ? 48 + grit * 0.3 : 150 + grit;
  });
  const map = canvasTexture((ctx, w, h) => {
    const image = ctx.createImageData(w, h);
    const bw = 128;
    const bh = 52;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const row = Math.floor(y / bh);
        const ox = row % 2 ? bw / 2 : 0;
        const lx = (x + ox) % bw;
        const ly = y % bh;
        const mortar = lx < 7 || ly < 6;
        const n = fbm(x * 0.03, y * 0.03);
        const grime = fbm(x * 0.008, y * 0.01) * 0.35;
        const i = (y * w + x) * 4;
        if (mortar) {
          const g = 92 + n * 28 - grime * 30;
          image.data[i] = g + 8;
          image.data[i + 1] = g;
          image.data[i + 2] = g - 8;
        } else {
          image.data[i] = 118 + n * 46 - grime * 40;
          image.data[i + 1] = 52 + n * 22 - grime * 18;
          image.data[i + 2] = 40 + n * 14 - grime * 12;
        }
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    ctx.fillStyle = 'rgba(30, 18, 12, 0.18)';
    for (let i = 0; i < 40; i += 1) {
      ctx.beginPath();
      ctx.ellipse(hash(i * 9) * w, hash(i * 17) * h, 18 + hash(i) * 40, 8 + hash(i + 3) * 16, hash(i) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }, size, size);
  const roughness = greyCanvas(size, size, (x, y) => 150 + fbm(x * 0.05, y * 0.05) * 80);
  return { map, normal: normalFromHeight(height, 3.2), roughness };
}

export function floorMaps() {
  const size = 1024;
  const height = greyCanvas(size, size, (x, y) => {
    const plank = Math.floor(x / 128);
    const seam = x % 128 < 4;
    const grain = fbm(x * 0.02, y * 0.08 + plank) * 50;
    const knot = Math.hypot((x % 128) - 40 - plank * 3, (y % 220) - 70) < 10 ? -40 : 0;
    return seam ? 40 : 140 + grain + knot;
  });
  const map = canvasTexture((ctx, w, h) => {
    const image = ctx.createImageData(w, h);
    for (let plank = 0; plank < 8; plank += 1) {
      const base = 48 + (plank * 7) % 18;
      for (let y = 0; y < h; y += 1) {
        for (let x = plank * 128; x < plank * 128 + 128; x += 1) {
          const grain = fbm(x * 0.035, y * 0.01 + plank * 4);
          const wear = fbm(x * 0.01, y * 0.006);
          const i = (y * w + x) * 4;
          image.data[i] = base + 38 + grain * 28 - wear * 16;
          image.data[i + 1] = base + 18 + grain * 14 - wear * 10;
          image.data[i + 2] = base + 6 + grain * 8;
          image.data[i + 3] = 255;
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    for (let plank = 0; plank < 8; plank += 1) {
      ctx.fillStyle = 'rgba(18, 10, 6, 0.55)';
      ctx.fillRect(plank * 128, 0, 3, h);
      const knotX = plank * 128 + 36 + (plank % 3) * 18;
      const knotY = 80 + plank * 90;
      const knot = ctx.createRadialGradient(knotX, knotY, 2, knotX, knotY, 16);
      knot.addColorStop(0, 'rgba(28, 14, 8, 0.85)');
      knot.addColorStop(1, 'rgba(28, 14, 8, 0)');
      ctx.fillStyle = knot;
      ctx.beginPath();
      ctx.arc(knotX, knotY % h, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 220, 170, 0.05)';
    ctx.fillRect(0, 0, w, h);
  }, size, size);
  const roughness = greyCanvas(size, size, (x, y) => 90 + fbm(x * 0.02, y * 0.02) * 70 + (x % 128 < 4 ? 40 : 0));
  return { map, normal: normalFromHeight(height, 2.2), roughness };
}

export function plywoodMaps() {
  const size = 1024;
  const height = greyCanvas(size, size, (x, y) => 120 + fbm(x * 0.03, y * 0.015) * 50 + Math.sin(y * 0.08) * 8);
  const map = canvasTexture((ctx, w, h) => {
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const grain = fbm(x * 0.02, y * 0.05);
        const chip = fbm(x * 0.08, y * 0.08) > 0.78 ? -28 : 0;
        const i = (y * w + x) * 4;
        image.data[i] = 132 + grain * 36 + chip;
        image.data[i + 1] = 92 + grain * 22 + chip * 0.6;
        image.data[i + 2] = 52 + grain * 12;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    ctx.strokeStyle = 'rgba(60, 32, 16, 0.25)';
    for (let i = 0; i < 18; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, i * 58);
      ctx.bezierCurveTo(w * 0.3, i * 58 + 10, w * 0.7, i * 58 - 8, w, i * 58 + 4);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(40, 22, 12, 0.2)';
    for (let i = 0; i < 30; i += 1) {
      ctx.fillRect(hash(i * 4) * w, hash(i * 7) * h, 20 + hash(i) * 50, 2);
    }
  }, size, size);
  const roughness = greyCanvas(size, size, (x, y) => 120 + fbm(x * 0.04, y * 0.04) * 90);
  return { map, normal: normalFromHeight(height, 1.8), roughness };
}

export function cardboardMaps() {
  const map = canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#b08958';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = `rgba(90, 58, 28, ${0.08 + (y % 9) / 80})`;
      ctx.fillRect(0, y, w, 1);
    }
    ctx.strokeStyle = 'rgba(70, 42, 20, 0.45)';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = 'rgba(40, 24, 12, 0.35)';
    ctx.font = '700 42px sans-serif';
    ctx.fillText('12 INCH', 36, 80);
    ctx.font = '500 28px sans-serif';
    ctx.fillText('HANDLE WITH CARE', 36, 124);
  }, 512, 512);
  return { map };
}

export function glassMaps() {
  const map = canvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(210, 224, 230, 0.18)';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i += 1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.02 + hash(i) * 0.05})`;
      ctx.beginPath();
      ctx.ellipse(hash(i * 3) * w, hash(i * 5) * h, 20 + hash(i) * 40, 6, hash(i) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 248, 230, 0.18)';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(w * 0.1, 0);
    ctx.lineTo(w * 0.45, h);
    ctx.stroke();
  }, 512, 512);
  const roughness = greyCanvas(512, 512, (x, y) => 40 + fbm(x * 0.03, y * 0.03) * 80);
  return { map, roughness };
}

export function streetTexture() {
  return canvasTexture((ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.5);
    sky.addColorStop(0, '#7eabd0');
    sky.addColorStop(0.45, '#f0d2a0');
    sky.addColorStop(1, '#f6e2c0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const buildings = [
      [0.0, 0.18, 0.2, 0.52, '#8d4c3c'],
      [0.18, 0.12, 0.18, 0.58, '#734034'],
      [0.36, 0.16, 0.22, 0.54, '#9a5c42'],
      [0.58, 0.1, 0.2, 0.6, '#804838'],
      [0.78, 0.2, 0.22, 0.5, '#a4684a'],
    ];
    buildings.forEach(([x, y, bw, bh, colour], bi) => {
      ctx.fillStyle = colour;
      ctx.fillRect(x * w, y * h, bw * w, bh * h);
      for (let row = 0; row < 5; row += 1) {
        for (let col = 0; col < 3; col += 1) {
          const wx = x * w + 16 + col * 34;
          const wy = y * h + 20 + row * 36;
          ctx.fillStyle = row === 2 && col === 1 ? '#f2d7a2' : '#d5e4ee';
          ctx.fillRect(wx, wy, 18, 24);
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.fillRect(wx, wy, 8, 24);
        }
      }
      ctx.fillStyle = '#3a241c';
      ctx.fillRect(x * w + bw * w * 0.38, (y + bh) * h - 36, 22, 36);
      void bi;
    });

    ctx.fillStyle = '#cbb394';
    ctx.fillRect(0, h * 0.7, w, h * 0.3);
    ctx.fillStyle = '#b79a78';
    ctx.fillRect(0, h * 0.82, w, h * 0.18);
    ctx.fillStyle = '#6d675c';
    ctx.fillRect(0, h * 0.78, w, 10);

    function tree(x, base, scale) {
      ctx.fillStyle = '#4a301c';
      ctx.fillRect(x - 6 * scale, base - 70 * scale, 12 * scale, 78 * scale);
      for (let i = 0; i < 18; i += 1) {
        ctx.fillStyle = i % 2 ? '#3d6a34' : '#2f542c';
        ctx.beginPath();
        ctx.arc(x + (hash(i + x) - 0.5) * 70 * scale, base - 70 * scale + (hash(i * 3) - 0.5) * 40 * scale, 16 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    tree(w * 0.14, h * 0.78, 1.2);
    tree(w * 0.48, h * 0.8, 1.45);
    tree(w * 0.82, h * 0.78, 1.15);

    ctx.fillStyle = '#2c2a28';
    ctx.fillRect(w * 0.62, h * 0.74, 90, 28);
    ctx.fillStyle = '#8aa0b0';
    ctx.fillRect(w * 0.64, h * 0.75, 28, 12);
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(w * 0.64, h * 0.8, 8, 0, Math.PI * 2);
    ctx.arc(w * 0.72, h * 0.8, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 206, 140, 0.12)';
    ctx.fillRect(0, 0, w, h);
  }, 1280, 768);
}

export function flyerWallTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#6d4030';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 18) {
      for (let x = 0; x < w; x += 36) {
        const shade = 90 + hash(x * 0.2 + y) * 40;
        ctx.fillStyle = `rgb(${shade + 30}, ${shade - 10}, ${shade - 24})`;
        ctx.fillRect(x + (y % 36 === 0 ? 0 : 18), y, 34, 16);
      }
    }
    const flyers = [
      ['NORTHERN QUARTER', '#efe2bc', '#24180f'],
      ['ALL NIGHTER', '#1a1a1a', '#f0a35a'],
      ['HOUSE', '#f2c14e', '#24180f'],
      ['TECHNO', '#111', '#f4efe4'],
      ['UKG', '#2f6f8f', '#fff'],
      ['WHITE LABELS', '#f7f1e6', '#24180f'],
      ['DIG DEEP', '#c45c26', '#fff8ee'],
      ['NO BACKS', '#f4efe4', '#8c2f2f'],
      ['303 CHAPEL', '#d6f25a', '#14210f'],
      ['NIGHT BUS', '#243044', '#e8a04a'],
      ['STRICTLY VINYL', '#7a1f3d', '#f6efe3'],
      ['FRESH IN', '#e23b2f', '#fff6ea'],
    ];
    for (let i = 0; i < 42; i += 1) {
      const flyer = flyers[i % flyers.length];
      const x = 20 + (i * 97) % (w - 180);
      const y = 16 + (i * 73) % (h - 140);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((hash(i * 9) - 0.5) * 0.35);
      ctx.fillStyle = flyer[1];
      ctx.fillRect(0, 0, 150, 96);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, 78, 150, 18);
      ctx.fillStyle = flyer[2];
      ctx.font = '700 18px sans-serif';
      ctx.fillText(flyer[0], 10, 42);
      ctx.font = '600 12px sans-serif';
      ctx.fillText('TIB STREET', 10, 68);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(40, 22, 12, 0.18)';
    ctx.fillRect(0, 0, w, h);
  }, 1024, 1024);
}

export function leatherTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#8d5538';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i += 1) {
      const x = hash(i * 3) * w;
      const y = hash(i * 7) * h;
      ctx.fillStyle = `rgba(30, 14, 8, ${0.04 + hash(i) * 0.08})`;
      ctx.fillRect(x, y, 3, 2);
    }
    ctx.strokeStyle = 'rgba(40, 20, 12, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = '#d8c4a0';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.28);
    ctx.lineTo(w * 0.72, h * 0.46);
    ctx.lineTo(w * 0.62, h * 0.5);
    ctx.lineTo(w * 0.7, h * 0.7);
    ctx.lineTo(w * 0.5, h * 0.58);
    ctx.lineTo(w * 0.3, h * 0.7);
    ctx.lineTo(w * 0.38, h * 0.5);
    ctx.lineTo(w * 0.28, h * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a1810';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 16, 0, Math.PI * 2);
    ctx.fill();
  }, 512, 512);
}

export function bagTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#3f5a38';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d7c7a2';
    ctx.font = '700 54px sans-serif';
    ctx.fillText('VINYL', 36, 120);
    ctx.font = '600 22px sans-serif';
    ctx.fillText('12" RECORDS', 38, 158);
    ctx.strokeStyle = 'rgba(20, 30, 16, 0.45)';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, w - 24, h - 24);
  }, 256, 256);
}

export function stickerSheet() {
  return canvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const stickers = [
      ['HOUSE', '#f2c14e', '#24180f'],
      ['TECHNO', '#1d1d1d', '#f4efe4'],
      ['UKG / 2-STEP', '#2f6f8f', '#f4efe4'],
      ['WHITE LABELS', '#f4efe4', '#24180f'],
      ['£5–£10 DIGS', '#e23b2f', '#fff6ea'],
      ['NIGHT BUS', '#f0a35a', '#1c2430'],
      ['ALL NIGHTER', '#7a1f3d', '#f6efe3'],
      ['303', '#d6f25a', '#14210f'],
      ['STRICTLY VINYL', '#111', '#f2c14e'],
      ['DIG DEEP', '#c45c26', '#fff8ee'],
      ['NO BACKS', '#f4efe4', '#8c2f2f'],
      ['MCR', '#243044', '#e8a04a'],
    ];
    stickers.forEach((sticker, i) => {
      const x = 20 + (i % 4) * 250 + (i % 3) * 8;
      const y = 24 + Math.floor(i / 4) * 150 + (i % 2) * 12;
      ctx.save();
      ctx.translate(x + 90, y + 40);
      ctx.rotate((hash(i * 11) - 0.5) * 0.5);
      ctx.fillStyle = sticker[1];
      ctx.fillRect(-90, -36, 180, 72);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.strokeRect(-90, -36, 180, 72);
      ctx.fillStyle = sticker[2];
      ctx.font = '700 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sticker[0], 0, 8);
      ctx.restore();
    });
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 3;
    ctx.font = '700 28px "Comic Sans MS", cursive, sans-serif';
    ctx.fillStyle = '#1a1a1a';
    ctx.fillText('HOUSE →', 40, 500);
    ctx.fillText('FRESH IN', 280, 540);
    ctx.fillStyle = 'rgba(232, 214, 170, 0.9)';
    ctx.fillRect(520, 470, 160, 36);
    ctx.fillStyle = '#333';
    ctx.font = '600 16px sans-serif';
    ctx.fillText('masking tape', 545, 494);
  }, 1024, 640);
}

export function posterTexture(title, colour, accent) {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 16, w, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 12; i += 1) ctx.fillRect(0, 30 + i * 28, w, 1);
    ctx.fillStyle = '#f6efe3';
    ctx.font = '700 36px Georgia, serif';
    ctx.fillText(title, 22, 84);
    ctx.font = '500 18px sans-serif';
    ctx.fillText('Northern Quarter', 22, 118);
    ctx.fillText('All welcome', 22, h - 36);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.58, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(20, 12, 8, 0.18)';
    ctx.fillRect(0, h * 0.7, w, 8);
  }, 360, 500);
}

export function chalkboardTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#1c2822';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#efe2bc';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText('NEW ARRIVALS', 36, 70);
    ctx.font = '500 26px Georgia, serif';
    ctx.fillText('– THE DELINQUENTS', 36, 128);
    ctx.fillText('– YUKON CLUB', 36, 172);
    ctx.fillText('– NIGHT VIBES', 36, 216);
    ctx.fillText('– WHITE 014', 36, 260);
    ctx.strokeStyle = 'rgba(239, 226, 188, 0.25)';
    ctx.beginPath();
    ctx.moveTo(30, 290);
    ctx.lineTo(300, 300);
    ctx.stroke();
  }, 460, 340);
}

export function signTexture(text, bg = '#1d1814', fg = '#f3e6c8') {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = fg;
    ctx.font = '700 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, h / 2 + 12);
  }, 640, 160);
}

export function spineTexture(seed) {
  return canvasTexture((ctx, w, h) => {
    const hue = Math.floor(hash(seed) * 360);
    ctx.fillStyle = `hsl(${hue} 28% ${22 + hash(seed + 2) * 28}%)`;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `hsl(${(hue + 40) % 360} 45% 62%)`;
    ctx.fillRect(0, 0, w, 10);
    ctx.fillRect(0, h - 12, w, 12);
    ctx.fillStyle = '#efe6d4';
    ctx.fillRect(2, 18, w - 4, h - 36);
    ctx.fillStyle = '#2a2118';
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '700 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(hash(seed + 4) > 0.5 ? '12"' : 'LP', 0, 4);
    ctx.restore();
  }, 32, 256);
}

export function vinylMaps() {
  const map = canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#0c0c0c';
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    for (let r = 40; r < w * 0.48; r += 1.4) {
      ctx.strokeStyle = `rgba(255,255,255,${0.015 + (r % 7) * 0.004})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    const shine = ctx.createRadialGradient(cx - 40, cy - 50, 10, cx, cy, w * 0.48);
    shine.addColorStop(0, 'rgba(255,255,255,0.16)');
    shine.addColorStop(0.4, 'rgba(255,255,255,0.02)');
    shine.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = shine;
    ctx.fillRect(0, 0, w, h);
  }, 512, 512);
  const roughness = greyCanvas(512, 512, (x, y) => {
    const d = Math.hypot(x - 256, y - 256);
    return 40 + (d % 8) * 6;
  });
  return { map, roughness };
}

export function metalMaps() {
  const map = canvasTexture((ctx, w, h) => {
    for (let y = 0; y < h; y += 1) {
      const v = 118 + Math.sin(y * 0.7) * 8 + fbm(2, y * 0.05) * 16;
      ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 4})`;
      ctx.fillRect(0, y, w, 1);
    }
  }, 512, 512);
  const roughness = greyCanvas(512, 512, (x, y) => 70 + Math.sin(y * 0.8) * 18);
  return { map, roughness };
}

export function strobeTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#b9b3a8';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i += 1) {
      const a = (i / 90) * Math.PI * 2;
      ctx.fillStyle = i % 2 ? '#2a2a2a' : '#efefef';
      ctx.beginPath();
      ctx.arc(w / 2 + Math.cos(a) * w * 0.46, h / 2 + Math.sin(a) * h * 0.46, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 512, 512);
}

export function contactShadowTexture() {
  return canvasTexture((ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 256, 256);
}

export function dividerTexture(text) {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#d8c4a0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3a2a1c';
    ctx.font = '700 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, h / 2 + 16);
  }, 512, 160);
}
