import { GrooveEngine } from './audio.js';
import {
  CRATES,
  averageCondition,
  formatPrice,
  recordById,
  recordsInCrate,
} from './records.js';
import { renderSleeve } from './sleeves.js';
import { flyerWallTexture } from './textures.js';
import { createShop } from './shop.js';

const START_BUDGET = 85;
const STACK_LIMIT = 8;

const $ = (id) => document.getElementById(id);

export function startGame() {
  const canvas = $('shop-canvas');
  const shop = createShop(canvas);
  const flyerUrl = flyerWallTexture().toDataURL('image/png');
  $('dig-wall').style.backgroundImage = `linear-gradient(180deg, rgba(30,16,8,0.18), rgba(20,10,6,0.42)), url(${flyerUrl})`;
  $('listen-wall').style.backgroundImage = `linear-gradient(180deg, rgba(30,16,8,0.12), rgba(20,10,6,0.28)), url(${flyerUrl})`;
  const audio = new GrooveEngine();

  const state = {
    mode: 'title',
    budget: START_BUDGET,
    crateId: null,
    digIndex: 0,
    listenStack: [],
    bag: [],
    owned: [],
    currentListenId: null,
    donning: false,
    pitch: 0,
    platterOn: false,
    purchased: false,
  };

  const ui = {
    title: $('title-screen'),
    hud: $('hud'),
    prompt: $('prompt'),
    budget: $('budget-label'),
    listenCount: $('listen-count'),
    bagCount: $('bag-count'),
    stack: $('stack-sleeves'),
    mute: $('mute-btn'),
    dig: $('dig-view'),
    listen: $('listen-view'),
    checkout: $('checkout-view'),
    toast: $('toast'),
    touch: $('touch-pad'),
  };

  let last = performance.now();
  let toastTimer = 0;
  let padPrev = {};
  let vinylDragging = false;

  function toast(message) {
    ui.toast.textContent = message;
    ui.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.add('hidden'), 2200);
  }

  function crateRecords() {
    return recordsInCrate(state.crateId);
  }

  function currentDigRecord() {
    return crateRecords()[state.digIndex];
  }

  function refreshHud() {
    ui.budget.textContent = formatPrice(state.budget);
    ui.listenCount.textContent = `${state.listenStack.length}/${STACK_LIMIT}`;
    ui.bagCount.textContent = String(state.bag.length);
    ui.stack.innerHTML = state.listenStack
      .map((id) => `<img src="${renderSleeve(recordById(id), 96)}" alt="" />`)
      .join('');
    const digStack = $('dig-listen-stack');
    if (digStack) {
      digStack.innerHTML = state.listenStack
        .map((id, index) => `<img src="${renderSleeve(recordById(id), 160)}" alt="" style="left:${index * 6}px; top:${index * 8}px; transform: rotate(${(index - 2) * 3}deg)" />`)
        .join('');
    }
    shop.setCarry(state.listenStack);
    ui.mute.textContent = audio.muted ? 'Sound off' : 'Sound on';
    ui.mute.setAttribute('aria-pressed', String(audio.muted));
  }

  function setMode(mode) {
    state.mode = mode;
    ui.title.classList.toggle('hidden', mode !== 'title');
    ui.hud.classList.toggle('hidden', mode === 'title');
    ui.dig.classList.toggle('hidden', mode !== 'dig');
    ui.listen.classList.toggle('hidden', mode !== 'listen');
    ui.checkout.classList.toggle('hidden', mode !== 'checkout');
    ui.dig.setAttribute('aria-hidden', String(mode !== 'dig'));
    ui.listen.setAttribute('aria-hidden', String(mode !== 'listen'));
    ui.checkout.setAttribute('aria-hidden', String(mode !== 'checkout'));
    ui.touch.classList.toggle('hidden', mode !== 'explore');
    if (mode !== 'explore' && document.pointerLockElement) document.exitPointerLock();
    if (mode === 'dig') renderDig();
    if (mode === 'listen') renderListen();
    if (mode === 'checkout') renderCheckout();
    shop.setView(mode === 'title' ? 'explore' : mode, state.crateId);
    refreshHud();
  }

  async function enterShop() {
    await audio.unlock();
    shop.beginWalkIn();
    setMode('explore');
    toast('The afternoon light is good for digging.');
  }

  function openCrate(crateId) {
    state.crateId = crateId;
    state.digIndex = 0;
    setMode('dig');
  }

  function renderDig() {
    const crate = CRATES.find((item) => item.id === state.crateId);
    const records = crateRecords();
    const record = currentDigRecord();
    $('dig-crate-name').textContent = crate.name;
    $('dig-index').textContent = `${state.digIndex + 1} / ${records.length}`;
    $('dig-sticker').textContent = `${record.condition} · ${formatPrice(record.price)} · ${record.bpm} BPM`;
    $('crate-divider').textContent = crate.short.toUpperCase();
    $('dig-sleeve').src = renderSleeve(record, 256);
    $('dig-sleeve').alt = `${record.artist} — ${record.title}`;
    $('dig-title').textContent = record.title;
    $('dig-artist').textContent = record.artist;
    $('dig-label').textContent = record.label;
    $('dig-year').textContent = String(record.year);
    $('dig-bpm').textContent = String(record.bpm);
    $('dig-genre').textContent = record.genre;
    $('dig-condition').textContent = record.condition;
    $('dig-price').textContent = formatPrice(record.price);
    $('dig-note').textContent = record.note;

    const stack = $('sleeve-stack');
    stack.innerHTML = '';
    records.forEach((item, index) => {
      const sleeve = document.createElement('div');
      sleeve.className = 'sleeve';
      sleeve.style.backgroundImage = `url(${renderSleeve(item, 256)})`;
      const depth = index - state.digIndex;
      sleeve.style.transform = `translateX(${Math.max(depth, 0) * 28}px) translateY(${Math.max(depth, 0) * -6}px) rotate(${Math.max(depth, 0) * 1.1}deg)`;
      sleeve.style.opacity = index < state.digIndex ? '0' : '1';
      sleeve.style.zIndex = String(records.length - index);
      if (index === state.digIndex) sleeve.dataset.current = 'true';
      stack.appendChild(sleeve);
    });
  }

  function flip(direction) {
    if (state.mode !== 'dig') return;
    const records = crateRecords();
    const current = $('sleeve-stack').querySelector('[data-current="true"]');
    if (current && direction > 0) current.classList.add('flipping');
    state.digIndex = (state.digIndex + direction + records.length) % records.length;
    window.setTimeout(renderDig, direction > 0 ? 180 : 0);
  }

  function setAside() {
    if (state.mode !== 'dig') return;
    const record = currentDigRecord();
    if (state.listenStack.includes(record.id) || state.bag.includes(record.id) || state.owned.includes(record.id)) {
      toast('That one is already out of the crate.');
      return;
    }
    if (state.listenStack.length >= STACK_LIMIT) {
      toast('Your arm is full. Listen to a few first.');
      return;
    }
    state.listenStack.push(record.id);
    refreshHud();
    renderDig();
    toast(`${record.title} is in the To Listen stack.`);
  }

  function renderListen() {
    const list = $('listen-list');
    const pile = $('listen-pile');
    if (!state.listenStack.length) {
      list.innerHTML = '<p class="note">Your stack is empty. Dig a crate and set a few aside.</p>';
      pile.innerHTML = '';
    } else {
      list.innerHTML = state.listenStack
        .map((id) => {
          const record = recordById(id);
          return `<button class="listen-item${id === state.currentListenId ? ' active' : ''}" data-id="${id}" type="button">
            <img src="${renderSleeve(record, 96)}" alt="" />
            <span>${record.artist}<small>${record.title} · ${record.bpm} BPM</small></span>
          </button>`;
        })
        .join('');
      pile.innerHTML = state.listenStack
        .map((id, index) => {
          const record = recordById(id);
          return `<button data-id="${id}" type="button" style="left:${index * 8}px; top:${index * 10}px; transform: rotate(${(index - 1) * 2}deg); z-index:${index + 1}">
            <img src="${renderSleeve(record, 180)}" alt="${record.title}" />
            <span class="price-tag">${record.condition} · ${formatPrice(record.price)}</span>
          </button>`;
        })
        .join('');
    }
    const record = state.currentListenId ? recordById(state.currentListenId) : null;
    $('listen-now').textContent = record ? `${record.artist} — ${record.title}` : 'Choose a record from your stack';
    $('vinyl-label').textContent = record ? record.title : 'No record';
    $('vinyl-label').style.backgroundImage = record ? `url(${renderSleeve(record, 128)})` : 'none';
    $('keep-record').disabled = !record;
    $('put-back').disabled = !record;
    $('platter-toggle').textContent = state.platterOn ? 'Stop' : 'Start';
    $('pitch-led').classList.toggle('on', Math.abs(state.pitch) < 0.05);
    $('vinyl').classList.toggle('spinning', state.platterOn);
    $('tonearm').classList.toggle('down', state.platterOn);
  }

  async function chooseListen(id) {
    state.currentListenId = id;
    const record = recordById(id);
    audio.load(record);
    state.platterOn = false;
    audio.stop(true);
    renderListen();
  }

  async function togglePlatter() {
    if (!state.currentListenId) {
      toast('Pull a record from the stack first.');
      return;
    }
    if (state.platterOn) {
      state.platterOn = false;
      audio.stop();
    } else {
      await audio.start();
      state.platterOn = true;
    }
    renderListen();
  }

  function dropNeedle(event) {
    const vinyl = $('vinyl');
    const rect = vinyl.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = x - cx;
    const dy = y - cy;
    const radius = Math.hypot(dx, dy) / (rect.width / 2);
    if (radius < 0.22 || radius > 0.98) return;
    const position = 1 - (radius - 0.22) / 0.76;
    audio.seek(position);
    const needle = $('needle');
    needle.style.left = `${(x / rect.width) * 100}%`;
    needle.style.top = `${(y / rect.height) * 100}%`;
    if (!state.platterOn) togglePlatter();
  }

  function keepRecord() {
    if (!state.currentListenId) return;
    const id = state.currentListenId;
    state.listenStack = state.listenStack.filter((item) => item !== id);
    if (!state.bag.includes(id)) state.bag.push(id);
    audio.stop();
    state.platterOn = false;
    state.currentListenId = state.listenStack[0] || null;
    if (state.currentListenId) audio.load(recordById(state.currentListenId));
    refreshHud();
    renderListen();
    toast('Kept for the bag.');
  }

  function putBack() {
    if (!state.currentListenId) return;
    const id = state.currentListenId;
    state.listenStack = state.listenStack.filter((item) => item !== id);
    audio.stop();
    state.platterOn = false;
    state.currentListenId = state.listenStack[0] || null;
    if (state.currentListenId) audio.load(recordById(state.currentListenId));
    refreshHud();
    renderListen();
    toast('Back in the crate.');
  }

  function bagRecords() {
    return state.bag.map(recordById);
  }

  function renderCheckout() {
    const records = bagRecords();
    const total = records.reduce((sum, record) => sum + record.price, 0);
    $('checkout-copy').textContent = records.length
      ? 'The clerk taps the counter. “Alright. Let’s see what you’ve kept.”'
      : 'Your bag is empty. Dig, listen, and keep what earns a place.';
    $('checkout-list').innerHTML = records
      .map((record) => `<li><span>${record.artist} — ${record.title}<br /><small>${record.condition}</small></span><strong>${formatPrice(record.price)}</strong></li>`)
      .join('');
    $('checkout-total').textContent = formatPrice(total);
    $('checkout-left').textContent = formatPrice(state.budget - total);
    $('checkout-condition').textContent = averageCondition(records);
    $('checkout-gems').textContent = String(records.filter((record) => record.gem).length);
    $('buy-btn').disabled = !records.length || total > state.budget;
    $('receipt').classList.add('hidden');
    if (total > state.budget) toast('That bag is over your £ budget.');
  }

  function buyBag() {
    const records = bagRecords();
    const total = records.reduce((sum, record) => sum + record.price, 0);
    if (!records.length) return;
    if (total > state.budget) {
      toast('Not enough left in the pocket.');
      return;
    }
    state.budget -= total;
    state.owned.push(...state.bag);
    const gems = records.filter((record) => record.gem).length;
    $('receipt').classList.remove('hidden');
    $('receipt').innerHTML = `<strong>Vinyl bag</strong><br />Spent ${formatPrice(total)} · Average condition ${averageCondition(records)} · Hidden gems spotted ${gems}.<br />Keep digging if the afternoon still has light.`;
    state.bag = [];
    state.purchased = true;
    refreshHud();
    $('checkout-list').innerHTML = '';
    $('checkout-copy').textContent = 'Bagged. The counter is clear if you want another dig.';
    $('buy-btn').disabled = true;
    toast('Bagged. The shop is still open.');
  }

  function interact() {
    if (state.mode === 'title') {
      enterShop();
      return;
    }
    if (state.mode !== 'explore') return;
    const target = shop.nearestInteractable();
    if (!target) return;
    if (target.kind === 'crate') openCrate(target.crateId);
    if (target.kind === 'listen') beginListen();
    if (target.kind === 'checkout') setMode('checkout');
  }

  function beginListen() {
    if (state.donning || state.mode === 'listen') return;
    if (state.mode === 'dig') setMode('explore');
    state.donning = true;
    shop.setHeadphones(true);
    audio.setHeadphones(true);
    toast('Headphones on.');
    window.setTimeout(() => {
      state.donning = false;
      setMode('listen');
      if (!state.currentListenId && state.listenStack[0]) chooseListen(state.listenStack[0]);
    }, 1400);
  }

  function back() {
    if (state.donning) return;
    if (state.mode === 'dig' || state.mode === 'listen' || state.mode === 'checkout') {
      if (state.mode === 'listen') {
        audio.stop();
        state.platterOn = false;
        shop.setHeadphones(false);
        audio.setHeadphones(false);
        toast('Headphones back around your neck.');
      }
      setMode('explore');
    }
  }

  function onKey(event, down) {
    if (['INPUT', 'TEXTAREA'].includes(event.target.tagName)) return;
    if (down && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (down) shop.keys.add(event.code);
    else shop.keys.delete(event.code);

    if (!down) return;
    if (state.mode === 'title') {
      enterShop();
      return;
    }
    if (event.code === 'Escape') back();
    if (state.mode === 'explore' && (event.code === 'Enter' || (event.code === 'KeyE' && shop.nearestInteractable()))) interact();
    if (state.mode === 'dig') {
      if (event.code === 'ArrowRight' || event.code === 'KeyD') flip(1);
      if (event.code === 'ArrowLeft' || event.code === 'KeyA') flip(-1);
      if (event.code === 'Enter') setAside();
      if (event.code === 'KeyE' && state.listenStack.length) {
        beginListen();
      }
    }
    if (state.mode === 'listen' && event.code === 'Space') togglePlatter();
    if (state.mode === 'checkout' && (event.code === 'Enter' || event.code === 'KeyE')) buyBag();
  }

  function pollGamepad() {
    const pad = navigator.getGamepads?.()[0];
    if (!pad) return;
    const pressed = (index) => Boolean(pad.buttons[index]?.pressed);
    const edge = (name, index) => {
      const now = pressed(index);
      const was = padPrev[name];
      padPrev[name] = now;
      return now && !was;
    };
    if (state.mode === 'title' && (edge('cross', 0) || edge('start', 9))) enterShop();
    if (state.mode === 'explore' && (edge('triangle', 3) || edge('crossExplore', 0))) interact();
    if (state.mode === 'dig' && edge('triangleDig', 3) && state.listenStack.length) {
      beginListen();
    }
    if (edge('circle', 1)) back();
    if (state.mode === 'dig') {
      if (edge('r1', 5) || edge('right', 15) || pad.axes[0] > 0.7 && !padPrev.stickR) flip(1);
      if (edge('l1', 4) || edge('left', 14) || pad.axes[0] < -0.7 && !padPrev.stickL) flip(-1);
      padPrev.stickR = pad.axes[0] > 0.7;
      padPrev.stickL = pad.axes[0] < -0.7;
      if (edge('crossDig', 0)) setAside();
    }
    if (state.mode === 'listen' && edge('crossListen', 0)) togglePlatter();
    if (state.mode === 'checkout' && edge('crossBuy', 0)) buyBag();
  }

  $('enter-shop').addEventListener('click', enterShop);
  ui.mute.addEventListener('click', async () => {
    await audio.unlock();
    audio.setMuted(!audio.muted);
    refreshHud();
  });
  $('flip-next').addEventListener('click', () => flip(1));
  $('flip-prev').addEventListener('click', () => flip(-1));
  $('set-aside').addEventListener('click', setAside);
  $('leave-crate').addEventListener('click', () => {
    toast('Left in the crate.');
    flip(1);
  });
  $('dig-back').addEventListener('click', back);
  $('listen-back').addEventListener('click', back);
  $('platter-toggle').addEventListener('click', togglePlatter);
  $('keep-record').addEventListener('click', keepRecord);
  $('put-back').addEventListener('click', putBack);
  $('buy-btn').addEventListener('click', buyBag);
  $('keep-digging').addEventListener('click', back);
  $('listen-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-id]');
    if (button) chooseListen(button.dataset.id);
  });
  $('listen-pile').addEventListener('click', (event) => {
    const button = event.target.closest('[data-id]');
    if (button) chooseListen(button.dataset.id);
  });
  $('take-stack').addEventListener('click', () => {
    if (!state.listenStack.length) {
      toast('Set a record aside first.');
      return;
    }
    beginListen();
  });
  $('pitch-slider').addEventListener('input', (event) => {
    state.pitch = Number(event.target.value);
    audio.setPitch(state.pitch);
    $('pitch-value').textContent = `${state.pitch > 0 ? '+' : ''}${state.pitch.toFixed(1)}%`;
  });
  $('volume-slider').addEventListener('input', (event) => {
    audio.setVolume(Number(event.target.value));
  });
  $('vinyl').addEventListener('pointerdown', (event) => {
    vinylDragging = true;
    dropNeedle(event);
  });
  window.addEventListener('pointermove', (event) => {
    if (vinylDragging && state.mode === 'listen') dropNeedle(event);
  });
  window.addEventListener('pointerup', () => {
    vinylDragging = false;
  });

  window.addEventListener('keydown', (event) => onKey(event, true));
  window.addEventListener('keyup', (event) => onKey(event, false));
  window.addEventListener('wheel', (event) => {
    if (state.mode === 'dig') flip(event.deltaY > 0 ? 1 : -1);
  }, { passive: true });

  let drag = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (state.mode !== 'explore') return;
    drag = { x: event.clientX, y: event.clientY, moved: false, button: event.button };
  });
  window.addEventListener('pointermove', (event) => {
    if (!drag || state.mode !== 'explore') return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;
    if (drag.moved || drag.button === 2) {
      shop.pointer.dx += event.movementX || dx;
      shop.pointer.dy += event.movementY || dy;
      drag.x = event.clientX;
      drag.y = event.clientY;
    }
  });
  window.addEventListener('pointerup', (event) => {
    if (!drag) return;
    if (state.mode === 'explore' && !drag.moved && drag.button === 0) shop.setWalkTargetFromClick(event);
    drag = null;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  ui.touch.querySelectorAll('[data-dir]').forEach((button) => {
    const dir = button.dataset.dir;
    const set = (on) => {
      shop.touch.x = 0;
      shop.touch.z = 0;
      if (!on) return;
      if (dir === 'left') shop.touch.x = -1;
      if (dir === 'right') shop.touch.x = 1;
      if (dir === 'up') shop.touch.z = -1;
      if (dir === 'down') shop.touch.z = 1;
    };
    button.addEventListener('pointerdown', () => set(true));
    button.addEventListener('pointerup', () => set(false));
    button.addEventListener('pointerleave', () => set(false));
  });
  $('touch-interact').addEventListener('click', interact);

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    if (!window.__DT) window.__DT = [];
    if (window.__DT.length < 4) window.__DT.push({ now, last, dt });
    last = now;
    pollGamepad();
    shop.update(dt, (state.mode === 'explore' || state.mode === 'title') && !state.donning);
    drawMinimap();
    if (state.mode === 'explore') {
      const target = shop.nearestInteractable();
      if (target) {
        ui.prompt.textContent = target.prompt;
        ui.prompt.classList.remove('hidden');
      } else {
        ui.prompt.classList.add('hidden');
      }
    } else {
      ui.prompt.classList.add('hidden');
    }
    requestAnimationFrame(frame);
  }

  refreshHud();
  requestAnimationFrame(frame);

  function drawMinimap() {
    const canvas = $('minimap');
    if (!canvas || ui.hud.classList.contains('hidden')) return;
    const ctx = canvas.getContext('2d');
    const map = shop.mapState();
    ctx.clearRect(0, 0, 168, 168);
    ctx.fillStyle = 'rgba(24, 20, 16, 0.2)';
    ctx.beginPath();
    ctx.arc(84, 84, 78, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 230, 230, 0.35)';
    ctx.strokeRect(28, 22, 112, 124);
    const plot = (x, z) => [84 + x * 14, 84 + z * 11];
    [[1.55, 1.7], [1.55, 0.15], [1.55, -1.4], [1.55, -2.95]].forEach(([x, z]) => {
      const [px, py] = plot(x, z);
      ctx.fillStyle = '#d8c4a0';
      ctx.fillRect(px - 5, py - 4, 10, 8);
    });
    const [lx, ly] = plot(-1.85, -3.55);
    ctx.fillStyle = '#c5c0b6';
    ctx.fillRect(lx - 5, ly - 4, 10, 8);
    const [px, py] = plot(map.x, map.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(map.facing);
    ctx.fillStyle = '#f4efe4';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f4efe4';
    ctx.font = '700 11px sans-serif';
    ctx.fillText('N', 80, 16);
  }

  window.DJPRO = {
    getState: () => ({ ...state, listenStack: [...state.listenStack], bag: [...state.bag], owned: [...state.owned] }),
    enterShop,
    teleport: (x, z, yaw) => shop.teleport(x, z, yaw),
    interact,
    openCrate,
    flip,
    setAside,
    openListen: () => beginListen(),
    chooseListen,
    togglePlatter,
    keepRecord,
    putBack,
    openCheckout: () => setMode('checkout'),
    buyBag,
    back,
    audio,
  };
  window.UNDERGROUND = window.DJPRO;
}
