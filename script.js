// Pattern Merge Puzzle
// Grid-based flip & merge game adapted from the original pattern clicker

// Scatter Merge Puzzle

// patterns 1..11 expected in images/ directory: pattern1.png ... pattern11.png
// As requested: when not翻开 (背面) 显示 pattern6; 翻开显示 pattern1..pattern5; 合成后显示 pattern7..pattern11

const patterns = [];
// try to load a larger range so merged levels can reference distinct files if you add them
for (let i = 1; i <= 30; i++) patterns.push(`images/pattern${i}.png`); // up to pattern30

const AREA = document.getElementById('pattern-area');
const scoreEl = document.getElementById('score');
const resetBtn = document.getElementById('reset');
const shuffleBtn = document.getElementById('shuffle');
const countdownEl = document.getElementById('countdown');

const TOTAL = 26; // number of scattered tiles (adjustable)
const BASE_OPEN_MIN = 1; // pattern1..5 are open states (levels 1..5)
const BASE_OPEN_MAX = 5;
const BACK_LEVEL = 6; // pattern6 when not flipped
// Mappings for merges
// First layer: flip reveals 1..5 (levels 1..5). First merge: level -> level+6 (1->7..5->11)
// Second layer mappings (example rules per user):
// two 9 -> 15, two 7 -> 14, two 8 -> 17, two 10 -> 13, two 11 -> 17
const MAX_LEVEL = 20; // some headroom if extra pattern files exist

let items = []; // {id, level, el, flipped}
let firstPick = null;
let score = 0;

let shuffleInterval = 60; // seconds
let shuffleTimer = null;
let remaining = shuffleInterval;

// size mapping: level -> size class index (1..6). We'll grow size per tier
function sizeClassForLevel(lvl) {
  // base levels 1..5 -> size-1..size-2; merged 7..11 -> larger
  if (lvl <= 2) return 'size-1';
  if (lvl <= 5) return 'size-2';
  if (lvl <= 8) return 'size-3';
  if (lvl <= 11) return 'size-4';
  if (lvl <= 15) return 'size-5';
  return 'size-6';
}

function placeRandomly(el) {
  const rect = AREA.getBoundingClientRect();
  const w = Math.max(48, rect.width * 0.07);
  const h = Math.max(48, rect.height * 0.07);
  const x = Math.random() * (rect.width - w);
  const y = Math.random() * (rect.height - h);
  const angle = (Math.random() - 0.5) * 40; // random rotation
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.transform = `rotate(${angle}deg)`;
}

function createItem(level, id) {
  const wrap = document.createElement('div');
  wrap.className = 'pattern drift ' + sizeClassForLevel(level);
  wrap.dataset.id = id;

  const img = document.createElement('img');
  // initially show BACK image (pattern6)
  img.src = patterns[BACK_LEVEL - 1] || '';
  wrap.appendChild(img);

  const badge = document.createElement('div');
  badge.className = 'badge';
  badge.textContent = level;
  wrap.appendChild(badge);

  wrap.addEventListener('click', () => onItemClick(id));
  wrap.addEventListener('mouseenter', () => wrap.classList.add('hover-wobble'));
  wrap.addEventListener('mouseleave', () => wrap.classList.remove('hover-wobble'));

  placeRandomly(wrap);

  AREA.appendChild(wrap);

  return {id, level, el: wrap, flipped: false};
}

function initScatter() {
  AREA.innerHTML = '';
  items = [];
  firstPick = null;
  score = 0;
  scoreEl.textContent = score;
  resetCountdown();

  for (let i = 0; i < TOTAL; i++) {
    const lvl = Math.floor(Math.random() * (BASE_OPEN_MAX - BASE_OPEN_MIN + 1)) + BASE_OPEN_MIN;
    const it = createItem(lvl, i);
    items.push(it);
  }
}

// Wind effect: move nearby items slightly based on mouse position
let lastMouse = {x: 0, y: 0};
AREA.addEventListener('mousemove', (ev) => {
  const rect = AREA.getBoundingClientRect();
  const mx = ev.clientX - rect.left;
  const my = ev.clientY - rect.top;
  lastMouse = {x: mx, y: my};
  items.forEach(it => {
    const r = it.el.getBoundingClientRect();
    const cx = r.left - rect.left + r.width / 2;
    const cy = r.top - rect.top + r.height / 2;
    const dx = mx - cx;
    const dy = my - cy;
    const dist = Math.sqrt(dx*dx + dy*dy);
    const influence = Math.max(0, 1 - dist / 250);
    const tx = dx * 0.03 * influence;
    const ty = dy * 0.02 * influence;
    const rot = (dx * 0.02 + dy * 0.01) * influence;
    it.el.style.transform = `translate(${tx}px, ${ty}px) rotate(${rot}deg)`;
  });
});

AREA.addEventListener('mouseleave', () => {
  // gently reset
  items.forEach(it => {
    it.el.style.transform = '';
  });
});

function onItemClick(id) {
  const it = items.find(x => x.id === id);
  if (!it) return;
  if (it.flipped) return; // already flipped

  it.flipped = true;
  const img = it.el.querySelector('img');
  img.src = patterns[it.level - 1] || '';
  it.el.classList.remove('drift');
  it.el.style.zIndex = 1000;

  if (!firstPick) {
    firstPick = it;
    return;
  }

  const a = firstPick;
  const b = it;
  firstPick = null;

  setTimeout(() => tryMerge(a, b), 520);
}

function tryMerge(a, b) {
  if (!a || !b) return;
  if (a.level === b.level) {
    // determine result level via two-tier rules
    let newLevel = null;

    // consistent layer mapping: every merge increases the level by +6
    // e.g. 1..5 -> 7..11, 7..11 -> 13..17, 13..17 -> 19..23, etc.
    newLevel = a.level + 6;

    // apply new level to a
    a.level = newLevel;
    const imgA = a.el.querySelector('img');
    // if an explicit image exists for this new level, use it; otherwise reuse a base image and tint
    if (patterns[newLevel - 1]) {
      imgA.src = patterns[newLevel - 1];
      a.el.style.filter = '';
    } else {
      // reuse a base image and apply a hue shift so the tile looks distinct
      imgA.src = patterns[(newLevel - 1) % patterns.length] || imgA.src;
      a.el.style.filter = `hue-rotate(${(newLevel * 47) % 360}deg) saturate(1.1) contrast(1.02)`;
    }
    // size up based on level
    a.el.className = 'pattern drift ' + sizeClassForLevel(newLevel);
    a.el.classList.add('merged');
    setTimeout(() => a.el.classList.remove('merged'), 700);

  // add glow briefly for high-level visuals
  a.el.classList.add('glow');
  setTimeout(() => a.el.classList.remove('glow'), 900);

  // spawn particles at the element center
  spawnParticlesAtElement(a.el, 12);

    // reset b to closed new base (1..5)
  b.level = Math.floor(Math.random() * (BASE_OPEN_MAX - BASE_OPEN_MIN + 1)) + BASE_OPEN_MIN;
    b.flipped = false;
    const imgB = b.el.querySelector('img');
    imgB.src = patterns[BACK_LEVEL - 1] || imgB.src;
    b.el.className = 'pattern drift ' + sizeClassForLevel(b.level);
    placeRandomly(b.el);

    // update badges and z-index
  a.el.querySelector('.badge').textContent = a.level;
    b.el.querySelector('.badge').textContent = b.level;
    a.el.style.zIndex = '';

    // bigger score for higher merges
    score += newLevel * 25;
    scoreEl.textContent = score;

    // continuous game: no victory. continue allowing merges.
    // chain merge: if another item already has this new level, merge automatically.
    // We'll auto-flip that item (if needed) so two newly-created second-tier tiles can combine.
    setTimeout(() => {
      const match = items.find(x => x.id !== a.id && x.level === a.level && !x.merging);
      if (match) {
        // guard against re-entrance
        a.merging = true;
        match.merging = true;

        // if match isn't flipped, flip it visually
        if (!match.flipped) {
          match.flipped = true;
          const img = match.el.querySelector('img');
          if (patterns[a.level - 1]) {
            img.src = patterns[a.level - 1];
            match.el.style.filter = '';
          } else {
            img.src = patterns[(a.level - 1) % patterns.length] || img.src;
            match.el.style.filter = `hue-rotate(${(a.level * 47) % 360}deg) saturate(1.1) contrast(1.02)`;
          }
          match.el.className = 'pattern drift ' + sizeClassForLevel(match.level);
          match.el.classList.remove('drift');
          match.el.style.zIndex = 900;
        }

        // small animation then merge
        match.el.classList.add('hover-wobble');
        setTimeout(() => {
          match.el.classList.remove('hover-wobble');
          tryMerge(a, match);
          // clear merging flags shortly after
          setTimeout(() => { a.merging = false; match.merging = false; }, 600);
        }, 300);
      }
    }, 350);
  } else {
    // not match: flip both back
    a.flipped = false;
    b.flipped = false;
    a.el.querySelector('img').src = patterns[BACK_LEVEL - 1] || '';
    b.el.querySelector('img').src = patterns[BACK_LEVEL - 1] || '';
    a.el.style.zIndex = '';
    b.el.style.zIndex = '';
  }
}

function doShuffle() {
  items.forEach(it => placeRandomly(it.el));
}

resetBtn.addEventListener('click', () => {
  initScatter();
});
shuffleBtn.addEventListener('click', () => doShuffle());

// countdown logic
function resetCountdown() {
  clearInterval(shuffleTimer);
  remaining = shuffleInterval;
  updateCountdownUI();
  shuffleTimer = setInterval(() => {
    remaining--;
    if (remaining <= 0) {
      doShuffle();
      remaining = shuffleInterval;
    }
    updateCountdownUI();
  }, 1000);
}

function updateCountdownUI() {
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  countdownEl.textContent = `${mm}:${ss}`;
}

// initialize
initScatter();
resetCountdown();

// particles & victory
const particlesLayer = document.getElementById('particles');
function spawnParticlesAtElement(el, count) {
  if (!particlesLayer) return; // no layer available
  const rect = el.getBoundingClientRect();
  const parentRect = document.body.getBoundingClientRect();
  const cx = rect.left + rect.width / 2 - parentRect.left;
  const cy = rect.top + rect.height / 2 - parentRect.top;

  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = 6 + Math.random() * 16;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    p.style.left = `${cx - size/2}px`;
    p.style.top = `${cy - size/2}px`;
    p.style.background = `hsl(${Math.random()*50+30}deg ${60+Math.random()*30}% ${60+Math.random()*20}%)`;
    particlesLayer.appendChild(p);

    // animate using CSS transitions
    const angle = Math.random() * Math.PI * 2;
    const dist = 40 + Math.random() * 80;
    const tx = Math.cos(angle) * dist;
    const ty = Math.sin(angle) * dist - 10;
    requestAnimationFrame(() => {
      p.style.transition = 'transform 700ms cubic-bezier(.2,.8,.2,1), opacity 700ms linear';
      p.style.transform = `translate(${tx}px, ${ty}px) scale(${0.6 + Math.random()})`;
      p.style.opacity = '0';
    });

    setTimeout(() => p.remove(), 900);
  }
}

// no victory modal; continuous merging game

