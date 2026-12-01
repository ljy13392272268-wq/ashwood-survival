// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Canvas shapes and text only — no images, no network.

import { BUILD, DAY_LENGTH, FIELD, FONT, PALETTE, VITALS } from './config.js';
import { KIND_BUSH, KIND_GRASS, KIND_ROCK, KIND_TREE, phaseOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

/** Deterministic speckles for the grass, from a fixed-seed generator. */
function speckles() {
  const out = [];
  let a = 1234567;
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 260; i += 1) {
    out.push({ x: rnd() * FIELD.width, y: 70 + rnd() * (FIELD.height - 80), r: 1 + rnd() * 2.4, c: rnd() < 0.5 ? PALETTE.grassB : PALETTE.grassC });
  }
  return out;
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a2f2a';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const dots = speckles();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    ctx.font = `${weight ? 'bold ' : ''}${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGround(state) {
    ctx.fillStyle = PALETTE.grassA;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const d of dots) circle(d.x, d.y, d.r, d.c);
    // The pond, top right.
    const p = state.pond || { x: 1080, y: 110, r: 88 };
    circle(p.x, p.y, p.r, PALETTE.water);
    circle(p.x, p.y, p.r - 10, '#35809e');
    ctx.strokeStyle = PALETTE.waterEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r - 4, 0.3, 2.4);
    ctx.stroke();
    // A dirt clearing where the survivor starts.
    ctx.fillStyle = PALETTE.dirt;
    ctx.beginPath();
    ctx.ellipse(640, 420, 74, 52, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawNode(n) {
    const wob = Math.sin(n.wobble) * 0.05;
    if (n.kind === KIND_TREE) {
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.rotate(wob);
      ctx.fillStyle = PALETTE.treeTrunk;
      ctx.fillRect(-5, -6, 10, 26);
      circle(0, -22, 26, PALETTE.treeLeaf);
      circle(-14, -12, 17, PALETTE.treeLeaf2);
      circle(14, -12, 17, PALETTE.treeLeaf);
      if (n.hits < n.maxHits) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = `bold 15px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(`${n.hits}`, 0, -52);
      }
      ctx.restore();
    } else if (n.kind === KIND_ROCK) {
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.moveTo(n.x - 22, n.y + 10);
      ctx.lineTo(n.x - 12, n.y - 16);
      ctx.lineTo(n.x + 10, n.y - 18);
      ctx.lineTo(n.x + 22, n.y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(n.x - 16, n.y + 8);
      ctx.lineTo(n.x - 9, n.y - 11);
      ctx.lineTo(n.x + 8, n.y - 12);
      ctx.lineTo(n.x + 15, n.y + 6);
      ctx.closePath();
      ctx.fill();
    } else if (n.kind === KIND_BUSH) {
      circle(n.x, n.y - 4, 18, PALETTE.treeLeaf2);
      circle(n.x - 12, n.y + 4, 12, PALETTE.treeLeaf);
      circle(n.x + 12, n.y + 4, 12, PALETTE.treeLeaf);
      for (let i = 0; i < 4; i += 1) {
        const a = i * 1.7;
        circle(n.x + Math.cos(a) * 12, n.y + Math.sin(a) * 8 - 2, 3.4, PALETTE.berry);
      }
    } else {
      ctx.strokeStyle = PALETTE.fiber;
      ctx.lineWidth = 2.5;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(n.x + i * 8, n.y + 8);
        ctx.quadraticCurveTo(n.x + i * 8 + 3, n.y - 6, n.x + i * 8 + 6, n.y - 12);
        ctx.stroke();
      }
    }
  }

  // The flame alone (no glow, no stone ring): drawn once in the daytime pass,
  // and again after the night overlay so firelight is never dimmed by darkness.
  function drawFlame(s, clock) {
    const flick = 1 + Math.sin(clock * 9 + s.x) * 0.14;
    ctx.fillStyle = PALETTE.fireOut;
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 10);
    ctx.quadraticCurveTo(s.x - 14, s.y - 12, s.x, s.y - 22 * flick);
    ctx.quadraticCurveTo(s.x + 14, s.y - 12, s.x + 12, s.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.moveTo(s.x - 6, s.y + 10);
    ctx.quadraticCurveTo(s.x - 7, s.y - 4, s.x, s.y - 12 * flick);
    ctx.quadraticCurveTo(s.x + 7, s.y - 4, s.x + 6, s.y + 10);
    ctx.closePath();
    ctx.fill();
  }

  function drawStructure(s, clock) {
    if (s.kind === 'campfire') {
      circle(s.x, s.y, 26, '#5a4632');
      ctx.fillStyle = '#3a2f24';
      ctx.fillRect(s.x - 20, s.y + 12, 40, 6);
      const flick = 1 + Math.sin(clock * 9 + s.x) * 0.14;
      // The glow matches the 130 healing radius, so the safe ring is readable.
      const glow = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 130 * flick);
      glow.addColorStop(0, 'rgba(255, 190, 80, 0.5)');
      glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 130 * flick, 0, Math.PI * 2);
      ctx.fill();
      drawFlame(s, clock);
    } else if (s.kind === 'shelter') {
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(s.x - 34, s.y - 6, 68, 26);
      ctx.fillStyle = '#9c7442';
      ctx.beginPath();
      ctx.moveTo(s.x - 40, s.y - 4);
      ctx.lineTo(s.x, s.y - 44);
      ctx.lineTo(s.x + 40, s.y - 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5a4632';
      ctx.beginPath();
      ctx.moveTo(s.x - 30, s.y - 8);
      ctx.lineTo(s.x, s.y - 36);
      ctx.lineTo(s.x + 30, s.y - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2a1f14';
      ctx.fillRect(s.x - 10, s.y + 2, 20, 18);
    } else {
      ctx.strokeStyle = '#d8c49a';
      ctx.lineWidth = 4;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(s.x + i * 14, s.y + 12);
        ctx.lineTo(s.x + i * 14 + 5, s.y - 16);
        ctx.stroke();
      }
    }
  }

  function drawWolf(w, player) {
    const dir = Math.atan2(player.y - w.y, player.x - w.x);
    // A brave wolf (second night on) is bigger and darker than a stray.
    const big = w.brave ? 1.15 : 1;
    ctx.save();
    ctx.translate(w.x, w.y);
    // Ground shadow, so the wolf sits on the grass instead of floating.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 24 * big, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(dir);
    ctx.scale(big, big);
    // Tail: thick and up-curved, so the silhouette reads as a wolf and not
    // a fish even at 400 px, where the thin legs and ears nearly vanish.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(-23, 0);
    ctx.quadraticCurveTo(-34, -8, -36, -16);
    ctx.stroke();
    // Four thick, splayed legs: at 400 px a 3 px leg is one pixel and
    // invisible, so the legs are drawn long and wide enough to survive.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 4;
    for (const lx of [-14, -4, 8, 18]) {
      ctx.beginPath();
      ctx.moveTo(lx, 8);
      ctx.lineTo(lx, 21);
      ctx.stroke();
    }
    // Longer, darker body with a pale belly: the round grey blob of v2 read as
    // a mouse in thumbnails, and v3's 23 px body was still a grey lump at
    // 400 px. A 26 px dark flank against the pale belly reads as a wolf's
    // low, long silhouette even small.
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = w.brave ? '#43484f' : '#5a606b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c3c8d0';
    ctx.beginPath();
    ctx.ellipse(2, 4, 19, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head with a longer snout and taller upright ears.
    circle(25, 0, 10.5, w.brave ? '#43484f' : '#5a606b');
    ctx.fillStyle = w.brave ? '#383d45' : PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(31, -4.5);
    ctx.lineTo(49, 0);
    ctx.lineTo(31, 4.5);
    ctx.closePath();
    ctx.fill();
    circle(47, 0, 2.5, '#1c1c1c');
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(18, -8);
    ctx.lineTo(23, -25);
    ctx.lineTo(30, -7);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(18, 8);
    ctx.lineTo(23, 25);
    ctx.lineTo(30, 7);
    ctx.closePath();
    ctx.fill();
    // Red eyes with a bright rim, so a wolf reads at night and in thumbnails.
    ctx.fillStyle = 'rgba(255, 83, 71, 0.35)';
    ctx.beginPath();
    ctx.arc(30, -3.5, 5, 0, Math.PI * 2);
    ctx.arc(30, 3.5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5347';
    ctx.beginPath();
    ctx.arc(30, -3.5, 3, 0, Math.PI * 2);
    ctx.arc(30, 3.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Health pips above a hurt wolf.
    if (w.hp < 36) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(w.x - 18, w.y - 34, 36, 5);
      ctx.fillStyle = PALETTE.danger;
      ctx.fillRect(w.x - 18, w.y - 34, 36 * (w.hp / 36), 5);
    }
  }

  function drawPlayer(state) {
    const p = state.player;
    const blink = p.hurt > 0 && Math.floor(p.hurt * 12) % 2 === 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (blink) ctx.globalAlpha = 0.45;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Axe swing: a thin trail with a bright blade at the leading edge.
    if (p.swing > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 52, p.angle - 0.9, p.angle + 0.9);
      ctx.stroke();
      const bx = Math.cos(p.angle + 0.9) * 52;
      const by = Math.sin(p.angle + 0.9) * 52;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.rotate(p.angle);
    ctx.fillStyle = '#8a6f3f';
    ctx.fillRect(14, -3, 26, 6);
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(40, -9);
    ctx.lineTo(50, 0);
    ctx.lineTo(40, 9);
    ctx.closePath();
    ctx.fill();
    // Body: hooded survivor — a cloak mass trailing behind the facing
    // direction, then the body, then the hood, so the face sits on top of it.
    // (A bare circle read as a smiley / coin at 400 px; the cloak's wider,
    // darker shape is what makes the figure a person in a thumbnail.)
    ctx.fillStyle = PALETTE.playerCloak;
    ctx.beginPath();
    ctx.ellipse(-4, 0, 21, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    circle(0, 0, 14, PALETTE.player);
    circle(2, -2, 10, PALETTE.playerDark);
    // Eyes on the aiming side of the hood, so the survivor faces the mouse:
    // pale rims with dark pupils, readable against the dark hood.
    circle(7, -6.5, 3.5, '#f2ede0');
    circle(7, 2.5, 3.5, '#f2ede0');
    circle(8, -6.5, 1.8, '#1c1c1c');
    circle(8, 2.5, 1.8, '#1c1c1c');
    ctx.rotate(-p.angle);
    ctx.restore();
  }

  function nightAlpha(clock) {
    const f = clock / DAY_LENGTH;
    if (f < 0.55) return 0;
    if (f < 0.68) return ((f - 0.55) / 0.13) * 0.65;
    if (f < 0.98) return 0.65;
    // The dark lifts only in the last 2% of the night, so what you see is the
    // phase the HUD names: no bright field while it still says "night".
    return ((1 - f) / 0.02) * 0.65;
  }

  function drawHud(state) {
    const phase = phaseOf(state.clock);
    ctx.fillStyle = PALETTE.hudBg;
    ctx.fillRect(0, 0, FIELD.width, 56);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 56.5);
    ctx.lineTo(FIELD.width, 56.5);
    ctx.stroke();
    bar(ctx, 16, 14, 190, 18, state.health / VITALS.healthMax, '#e5534b', `♥ ${Math.ceil(state.health)}`);
    bar(ctx, 16, 34, 190, 12, state.hunger / VITALS.hungerMax, '#e8a33d', `🍖 ${Math.ceil(state.hunger)}`);
    // Day + clock dial.
    const cx = 640;
    const cy = 28;
    ctx.fillStyle = '#20293a';
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();
    const frac = state.clock / DAY_LENGTH;
    const sunA = -Math.PI / 2 + frac * Math.PI * 2;
    const sx = cx + Math.cos(sunA) * 14;
    const sy = cy + Math.sin(sunA) * 14;
    circle(sx, sy, 6, phase === 'night' ? '#dfe6f2' : PALETTE.gold);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, 14, -Math.PI / 2, sunA);
    ctx.stroke();
    text(`Day ${state.day} — ${phase}`, cx + 28, cy + 5, 14, PALETTE.muted, 'left');
    text(`Score ${state.score}`, 1064, 30, 20, PALETTE.text, 'left', true);
    text(`Kills ${state.slain}   ·   Gathered ${state.gathered}`, 1064, 50, 14, PALETTE.muted, 'left');
    if (state.muted) text('MUTED (M)', 1240, 30, 13, PALETTE.danger, 'right', true);
    // After death the top bar must not still promise survival: it names the run.
    const goal = state.over ? `You did not survive — Day ${state.day}`
      : state.nights >= 3 ? 'You survived 3 nights — keep going!' : `Survive ${3 - state.nights} more night${3 - state.nights === 1 ? '' : 's'} — Day ${state.day}`;
    text(goal, 300, 32, 16, PALETTE.gold, 'left');
  }

  function drawInventory(state) {
    const inv = state.inv;
    const slots = [
      ['🌲 Wood', inv.wood], ['🪨 Stone', inv.stone], ['🫐 Berry', inv.berry],
      ['🌾 Fiber', inv.fiber], ['🥩 Meat', inv.meat], ['🍖 Cooked', inv.cooked],
    ];
    const w = 118;
    const h = 44;
    const total = slots.length * (w + 8) - 8;
    let x = (FIELD.width - total) / 2;
    const y = FIELD.height - h - 12;
    for (const [label, count] of slots) {
      ctx.fillStyle = count > 0 ? 'rgba(20,28,40,0.85)' : 'rgba(20,28,40,0.55)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = PALETTE.hudBorder;
      ctx.strokeRect(x + 0.5, y + 0.5, w, h);
      text(label, x + 10, y + 19, 14, count > 0 ? PALETTE.text : PALETTE.muted, 'left');
      text(`× ${count}`, x + 10, y + 37, 15, count > 0 ? PALETTE.gold : PALETTE.muted, 'left', true);
      x += w + 8;
    }
    // Build menu, right side: name + cost, then a one-line effect, so the
    // first open already tells the player what each building is for.
    const bx = FIELD.width - 316;
    const by = FIELD.height - 196;
    ctx.fillStyle = 'rgba(12,18,28,0.8)';
    ctx.fillRect(bx, by, 300, 132);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.strokeRect(bx + 0.5, by + 0.5, 300, 132);
    text('Build  (aim, then press key)', bx + 12, by + 20, 13, PALETTE.muted, 'left');
    const builds = [
      ['1', BUILD.campfire], ['2', BUILD.shelter], ['3', BUILD.spikes],
    ];
    let row = 0;
    for (const [key, b] of builds) {
      const ok = inv.wood >= b.wood && inv.stone >= b.stone && inv.fiber >= b.fiber;
      const cost = `${b.wood} Wood ${b.stone} Stone${b.fiber ? ` ${b.fiber} Fiber` : ''}`;
      // 30 px pitch: the third row's effect line lands at by+61+2*30 = by+121,
      // inside the 132 px panel — v2's 34 px pitch put its baseline on the
      // panel's bottom edge and cut the text in half.
      text(`[${key}] ${b.name}`, bx + 12, by + 44 + row * 30, 14, ok ? PALETTE.text : PALETTE.muted, 'left', ok);
      text(cost, bx + 150, by + 44 + row * 30, 13, ok ? PALETTE.gold : PALETTE.muted, 'left');
      text(b.desc, bx + 12, by + 61 + row * 30, 12, PALETTE.muted, 'left');
      row += 1;
    }
    text('WASD / Arrows move · Mouse aim', 16, FIELD.height - 86, 13, PALETTE.muted, 'left');
    text('Q eat berry · R eat meat · F cook by fire · P pause · M mute', 16, FIELD.height - 66, 13, PALETTE.muted, 'left');
    text('Click / E: chop, mine, pick, attack', 16, FIELD.height - 46, 13, PALETTE.muted, 'left');
  }

  function drawFloats(state) {
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      text(f.text, f.x, f.y, 15, f.color, 'center', true);
    }
    ctx.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt, accent) {
    const w = 640;
    const h = 150 + lines.length * 30;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = accent || PALETTE.hudBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 104 + i * 30, 19, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + h - 28, 20, PALETTE.gold, 'center');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen. */
  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGround(state);
    for (const n of state.nodes) if (n.active) drawNode(n);
    for (const s of state.structures) drawStructure(s, state.clock);
    for (const w of state.wolves) if (w.active) drawWolf(w, state.player);
    drawPlayer(state);
    // Night falls over everything except the firelight. The glow is redrawn
    // after the dark (same 130 radius as the healing ring), and so are the
    // flames, so a lit campfire still looks hot at midnight. A vignette
    // darkens the corners so night reads even in a 400px thumbnail.
    const alpha = nightAlpha(state.clock);
    if (alpha > 0) {
      ctx.fillStyle = PALETTE.night;
      ctx.globalAlpha = alpha;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.globalAlpha = 1;
      const vig = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
      vig.addColorStop(0, 'rgba(0,0,12,0)');
      vig.addColorStop(1, 'rgba(0,0,12,0.28)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      for (const s of state.structures) {
        if (s.kind !== 'campfire') continue;
        const glow = ctx.createRadialGradient(s.x, s.y, 6, s.x, s.y, 130);
        glow.addColorStop(0, 'rgba(255, 170, 70, 0.34)');
        glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 130, 0, Math.PI * 2);
        ctx.fill();
        drawFlame(s, state.clock);
      }
    }
    drawFloats(state);
    if (screen === SCREEN_TITLE) {
      drawHud(state);
      drawPanel('ASHWOOD', [
        'Survive the night. Chop wood, gather berries,',
        'build a campfire — and keep the wolves at bay.',
        'WASD / Arrows move · Mouse aim · Click / E chop',
        '1/2/3 build · Q/R eat · F cook · P pause · M mute',
        `Best run: ${best} points`,
      ], 'Press Space or click to start', PALETTE.gold);
      return;
    }
    drawHud(state);
    // The inventory and build menu belong to play only: on the death and
    // victory panels they would cover the survivor and the panel itself.
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawInventory(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The island waits for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel('You did not survive', [
        `Days lived: ${state.day}   ·   Score: ${state.score}`,
        `Wolves slain: ${state.slain}   ·   Gathered: ${state.gathered}`,
        `Best run: ${best} points`,
      ], 'Press Space or click to try again', PALETTE.danger);
    } else if (screen === SCREEN_WON) {
      drawPanel('You survived 3 nights!', [
        `Days lived: ${state.day}   ·   Score: ${state.score}`,
        'The dawn is yours. Keep playing, or start a new run.',
        `Best run: ${best} points`,
      ], 'Press Space to keep playing · R for a new run', PALETTE.good);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
