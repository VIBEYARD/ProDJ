const cache = new Map();

function hash(text) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function rng(seed) {
  let state = seed || 1;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 1 | state);
    state ^= state + Math.imul(state ^ (state >>> 7), 61 | state);
    return ((state ^ (state >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((entry, index) => {
    ctx.fillText(entry, x, y + index * lineHeight);
  });
}

function drawMotif(ctx, record, rand, size) {
  const [ink, accent, paper, warm] = record.palette;
  ctx.save();
  switch (record.motif) {
    case 'sun':
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(size * 0.68, size * 0.34, size * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = paper;
      ctx.lineWidth = 3;
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(size * 0.68 + Math.cos(a) * size * 0.2, size * 0.34 + Math.sin(a) * size * 0.2);
        ctx.lineTo(size * 0.68 + Math.cos(a) * size * 0.28, size * 0.34 + Math.sin(a) * size * 0.28);
        ctx.stroke();
      }
      break;
    case 'canal':
      ctx.fillStyle = accent;
      ctx.fillRect(0, size * 0.42, size, size * 0.08);
      ctx.fillStyle = warm;
      for (let i = 0; i < 7; i += 1) {
        ctx.fillRect(size * 0.08 + i * size * 0.13, size * 0.28, size * 0.08, size * 0.14);
      }
      break;
    case 'arch':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.58, size * 0.28, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = warm;
      ctx.fillRect(size * 0.22, size * 0.58, size * 0.56, size * 0.08);
      break;
    case 'organ':
      ctx.fillStyle = accent;
      for (let i = 0; i < 9; i += 1) {
        const h = size * (0.12 + (i % 3) * 0.05);
        ctx.fillRect(size * 0.18 + i * size * 0.07, size * 0.46 - h, size * 0.045, h);
      }
      break;
    case 'wave':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      for (let row = 0; row < 4; row += 1) {
        ctx.beginPath();
        for (let x = 0; x <= size; x += 8) {
          const y = size * 0.34 + row * 18 + Math.sin(x * 0.04 + row) * 10;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    case 'rope':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(size * 0.12, size * 0.3);
      ctx.bezierCurveTo(size * 0.4, size * 0.18, size * 0.6, size * 0.5, size * 0.88, size * 0.32);
      ctx.stroke();
      break;
    case 'skip':
      ctx.fillStyle = accent;
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.arc(size * 0.2 + i * size * 0.12, size * 0.34 + (i % 2) * 18, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'grid':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        ctx.beginPath();
        ctx.moveTo(size * 0.16, size * 0.22 + i * 16);
        ctx.lineTo(size * 0.84, size * 0.22 + i * 16);
        ctx.stroke();
      }
      break;
    case 'glass':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(size * 0.34, size * 0.2, size * 0.32, size * 0.28);
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.48);
      ctx.lineTo(size * 0.5, size * 0.58);
      ctx.stroke();
      break;
    case 'break':
      ctx.fillStyle = accent;
      for (let i = 0; i < 18; i += 1) {
        ctx.fillRect(size * 0.14 + (i % 9) * 28, size * 0.24 + Math.floor(i / 9) * 36, 16, 22 + (i % 3) * 8);
      }
      break;
    case 'speed':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 5;
      for (let i = 0; i < 7; i += 1) {
        ctx.beginPath();
        ctx.moveTo(size * 0.12, size * 0.22 + i * 16);
        ctx.lineTo(size * 0.88, size * 0.18 + i * 16);
        ctx.stroke();
      }
      break;
    case 'bus':
      ctx.fillStyle = accent;
      ctx.fillRect(size * 0.18, size * 0.26, size * 0.64, size * 0.22);
      ctx.fillStyle = ink;
      ctx.fillRect(size * 0.24, size * 0.3, size * 0.16, size * 0.1);
      ctx.fillRect(size * 0.46, size * 0.3, size * 0.16, size * 0.1);
      ctx.fillStyle = paper;
      ctx.beginPath();
      ctx.arc(size * 0.32, size * 0.5, 10, 0, Math.PI * 2);
      ctx.arc(size * 0.68, size * 0.5, 10, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'brick':
      ctx.fillStyle = warm;
      for (let row = 0; row < 5; row += 1) {
        for (let col = 0; col < 6; col += 1) {
          const ox = row % 2 ? 18 : 0;
          ctx.fillRect(size * 0.12 + col * 42 + ox, size * 0.2 + row * 22, 36, 16);
        }
      }
      break;
    case 'acid':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = size * 0.12; x < size * 0.88; x += 6) {
        const y = size * 0.36 + Math.sin(x * 0.08) * 28 * Math.sin(x * 0.015);
        if (x === size * 0.12) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      break;
    case 'volt':
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(size * 0.56, size * 0.16);
      ctx.lineTo(size * 0.38, size * 0.4);
      ctx.lineTo(size * 0.5, size * 0.4);
      ctx.lineTo(size * 0.42, size * 0.62);
      ctx.lineTo(size * 0.66, size * 0.34);
      ctx.lineTo(size * 0.52, size * 0.34);
      ctx.closePath();
      ctx.fill();
      break;
    case 'fog':
      for (let i = 0; i < 5; i += 1) {
        ctx.fillStyle = `rgba(180, 200, 208, ${0.18 + i * 0.08})`;
        ctx.fillRect(0, size * 0.22 + i * 18, size, 14);
      }
      break;
    case 'pulse':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(size * 0.1, size * 0.4);
      ctx.lineTo(size * 0.28, size * 0.4);
      ctx.lineTo(size * 0.34, size * 0.22);
      ctx.lineTo(size * 0.42, size * 0.56);
      ctx.lineTo(size * 0.5, size * 0.4);
      ctx.lineTo(size * 0.9, size * 0.4);
      ctx.stroke();
      break;
    case 'night':
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(size * 0.7, size * 0.28, size * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(size * 0.74, size * 0.26, size * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'white':
    case 'test':
    case 'dubplate':
    case 'stamp':
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(size * 0.18, size * 0.2, size * 0.64, size * 0.28);
      ctx.fillStyle = ink;
      ctx.font = `600 ${Math.round(size * 0.045)}px Georgia, serif`;
      ctx.fillText(record.title.toUpperCase(), size * 0.22, size * 0.36);
      break;
    case 'scratch':
      ctx.strokeStyle = warm;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 14; i += 1) {
        ctx.beginPath();
        ctx.moveTo(rand() * size, rand() * size * 0.6);
        ctx.lineTo(rand() * size, rand() * size * 0.6);
        ctx.stroke();
      }
      break;
    case 'bolt':
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(size * 0.58, size * 0.16);
      ctx.lineTo(size * 0.4, size * 0.38);
      ctx.lineTo(size * 0.52, size * 0.38);
      ctx.lineTo(size * 0.4, size * 0.6);
      ctx.lineTo(size * 0.68, size * 0.32);
      ctx.lineTo(size * 0.54, size * 0.32);
      ctx.closePath();
      ctx.fill();
      break;
    default:
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.34, size * 0.14, 0, Math.PI * 2);
      ctx.fill();
  }
  ctx.restore();
}

export function renderSleeve(record, size = 512) {
  const key = `${record.id}:${size}`;
  if (cache.has(key)) return cache.get(key).url;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = rng(hash(record.id + record.title));
  const [ink, accent, paper, warm] = record.palette;
  const whiteish = record.crate === 'white';

  ctx.fillStyle = whiteish ? paper : ink;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = whiteish ? '#f7f1e6' : paper;
  ctx.globalAlpha = whiteish ? 1 : 0.08;
  for (let i = 0; i < 40; i += 1) {
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  ctx.globalAlpha = 1;

  if (!whiteish) {
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, size * 0.045, size);
    ctx.fillStyle = accent;
    ctx.fillRect(0, size * 0.78, size, size * 0.22);
  } else {
    ctx.strokeStyle = '#cbbfa8';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, size - 24, size - 24);
  }

  drawMotif(ctx, record, rand, size);

  ctx.fillStyle = whiteish ? ink : paper;
  ctx.font = `700 ${Math.round(size * 0.055)}px Georgia, serif`;
  wrapText(ctx, record.artist.toUpperCase(), size * 0.08, size * 0.7, size * 0.84, size * 0.06, 2);

  ctx.font = `500 ${Math.round(size * 0.038)}px Georgia, serif`;
  ctx.fillStyle = whiteish ? '#4a4036' : ink;
  wrapText(ctx, record.title, size * 0.08, size * 0.86, size * 0.7, size * 0.045, 2);

  ctx.font = `600 ${Math.round(size * 0.028)}px sans-serif`;
  ctx.fillStyle = whiteish ? '#6a5a45' : paper;
  ctx.fillText(`${record.label}  ·  ${record.year}`, size * 0.08, size * 0.95);

  if (whiteish) {
    ctx.save();
    ctx.translate(size * 0.62, size * 0.28);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#1a1a1a';
    ctx.font = `700 ${Math.round(size * 0.045)}px "Comic Sans MS", cursive, sans-serif`;
    ctx.fillText(record.title.slice(0, 16), 0, 0);
    ctx.restore();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = size * 0.018;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.48, size * 0.28, 0.2, 2.4);
  ctx.stroke();

  ctx.fillStyle = 'rgba(40, 24, 12, 0.18)';
  ctx.beginPath();
  ctx.moveTo(size, size * 0.86);
  ctx.lineTo(size * 0.9, size);
  ctx.lineTo(size, size);
  ctx.fill();

  const gloss = ctx.createLinearGradient(0, 0, size, size);
  gloss.addColorStop(0, 'rgba(255,255,255,0.16)');
  gloss.addColorStop(0.35, 'rgba(255,255,255,0.02)');
  gloss.addColorStop(1, 'rgba(255,255,255,0.08)');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = record.condition === 'VG' ? '#f0d24a' : '#f4f0c8';
  ctx.save();
  ctx.translate(size * 0.72, size * 0.08);
  ctx.rotate(0.08);
  ctx.fillRect(0, 0, size * 0.24, size * 0.1);
  ctx.fillStyle = '#24180f';
  ctx.font = `700 ${Math.round(size * 0.028)}px sans-serif`;
  ctx.fillText(`${record.condition} £${record.price}`, size * 0.02, size * 0.045);
  ctx.font = `600 ${Math.round(size * 0.022)}px sans-serif`;
  ctx.fillText(`${record.bpm} BPM`, size * 0.02, size * 0.08);
  ctx.restore();

  const url = canvas.toDataURL('image/png');
  cache.set(key, { canvas, url });
  return url;
}

export function sleeveCanvas(record, size = 512) {
  renderSleeve(record, size);
  return cache.get(`${record.id}:${size}`).canvas;
}
