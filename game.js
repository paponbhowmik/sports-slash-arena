(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const canvas = $('gameCanvas');
  const ctx = canvas.getContext('2d');
  const stage = $('stage');
  const ui = {
    menu: $('menuScreen'), pause: $('pauseScreen'), over: $('overScreen'),
    start: $('startBtn'), pauseBtn: $('pauseBtn'), resume: $('resumeBtn'),
    pauseMenu: $('pauseMenuBtn'), again: $('playAgainBtn'), overMenu: $('overMenuBtn'),
    help: $('helpBtn'), helpModal: $('helpModal'), closeHelp: $('closeHelp'), helpDone: $('helpDone'),
    sound: $('soundBtn'), bestTop: $('bestTop'), bestMenu: $('bestMenu'), score: $('scoreValue'),
    time: $('timeValue'), lives: $('livesValue'), combo: $('comboValue'), level: $('levelValue'),
    pace: $('paceValue'), difficulty: $('difficultyLabel'), difficultyBar: $('difficultyBar'),
    status: $('statusText'), toast: $('coachToast'), coach: $('coachMessage'),
    flash: $('damageFlash'), finalScore: $('finalScore'), finalBalls: $('finalBalls'),
    finalCombo: $('finalCombo'), finalLevel: $('finalLevel'), newBest: $('newBest'),
    resultTitle: $('resultTitle'), resultDescription: $('resultDescription'), resultKicker: $('resultKicker'),
    resultSymbol: $('resultSymbol')
  };

  const SPORT_TYPES = ['football', 'cricket', 'volleyball', 'baseball', 'shuttlecock', 'tennis', 'pingpong', 'golf'];
  const PALETTES = {
    football: ['#ffffff', '#dce8f3', '#7f96aa'], cricket: ['#ff6b78', '#c61f3a', '#650f2b'],
    volleyball: ['#fffef3', '#dce7ef', '#7896a8'], baseball: ['#fffdf8', '#e6e9ec', '#8295a7'],
    shuttlecock: ['#ffffff', '#dce8f1', '#8297a9'], tennis: ['#e5ff68', '#a9d52d', '#5c8b20'],
    pingpong: ['#ffffff', '#edf4fa', '#9eb1c3'], golf: ['#f5fbff', '#dce8f0', '#8296a9']
  };

  let width = 900, height = 560, dpr = 1;
  let state = 'menu', lastFrame = 0, elapsed = 0, timeLeft = 60;
  let score = 0, lives = 3, ballsSliced = 0, comboCount = 0, combo = 1, bestCombo = 1;
  let bestScore = loadBest(), level = 1, lastSliceAt = -10, spawnClock = .35;
  let objects = [], particles = [], floaters = [], trail = [], ambient = [];
  let pointerDown = false, lastPointer = null, screenShake = 0, toastTimer = 0;
  let soundOn = true, audioContext = null;

  function loadBest() { try { return Number(localStorage.getItem('sportsSlashBest') || 0); } catch (_) { return 0; } }
  function saveBest(value) { try { localStorage.setItem('sportsSlashBest', String(value)); } catch (_) {} }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function rand(min, max) { return min + Math.random() * (max - min); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function resize() {
    const rect = stage.getBoundingClientRect();
    width = Math.max(320, rect.width);
    height = Math.max(380, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ambient = Array.from({ length: Math.round(width / 28) }, (_, i) => ({
      x: (i * 83.7) % width, y: (i * 51.3) % height, r: rand(.7, 2), phase: rand(0, 6.28), speed: rand(.4, 1.4)
    }));
  }

  function updateHud() {
    ui.score.textContent = String(score).padStart(4, '0');
    ui.time.innerHTML = `${Math.ceil(timeLeft)}<span>s</span>`;
    ui.lives.textContent = `${'♥ '.repeat(lives).trim()}${'♡ '.repeat(3 - lives).trim()}`;
    ui.combo.textContent = `x${combo}`;
    ui.level.textContent = String(level).padStart(2, '0');
    ui.bestTop.textContent = String(bestScore).padStart(4, '0');
    ui.bestMenu.textContent = String(bestScore).padStart(4, '0');
    const pct = ((level - 1) / 9) * 100;
    ui.difficultyBar.style.width = `${pct}%`;
    const pace = level < 3 ? 'WARM UP' : level < 5 ? 'RISING' : level < 8 ? 'INTENSE' : 'MAX SPEED';
    ui.pace.textContent = pace;
    ui.difficulty.textContent = pace;
  }

  function showToast(message, duration = 2.1) {
    ui.coach.textContent = message;
    ui.toast.classList.add('show');
    toastTimer = duration;
  }

  function flashDamage() {
    ui.flash.classList.remove('active');
    void ui.flash.offsetWidth;
    ui.flash.classList.add('active');
  }

  function initAudio() {
    if (!soundOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioContext) audioContext = new AC();
      if (audioContext.state === 'suspended') audioContext.resume();
    } catch (_) {}
  }

  function tone(freq, duration = .08, type = 'sine', volume = .025) {
    if (!soundOn) return;
    initAudio();
    if (!audioContext) return;
    try {
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, audioContext.currentTime);
      gain.gain.setValueAtTime(volume, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
      osc.connect(gain); gain.connect(audioContext.destination);
      osc.start(); osc.stop(audioContext.currentTime + duration);
    } catch (_) {}
  }

  function startGame() {
    state = 'playing'; elapsed = 0; timeLeft = 60; score = 0; lives = 3; ballsSliced = 0;
    comboCount = 0; combo = 1; bestCombo = 1; lastSliceAt = -10; spawnClock = .45; level = 1;
    objects = []; particles = []; floaters = []; trail = []; screenShake = 0; pointerDown = false; lastPointer = null;
    ui.menu.classList.add('hidden'); ui.pause.classList.add('hidden'); ui.over.classList.add('hidden');
    ui.pauseBtn.disabled = false; ui.status.textContent = 'SLICE SPORTS BALLS · AVOID DANGER';
    updateHud(); showToast('Match started! Slice the sports balls and dodge the hazards.', 2.7); tone(560, .12, 'triangle', .03);
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused'; pointerDown = false; lastPointer = null;
    ui.pause.classList.remove('hidden'); ui.pauseBtn.disabled = true;
  }

  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing'; ui.pause.classList.add('hidden'); ui.pauseBtn.disabled = false; lastFrame = 0;
  }

  function backToMenu() {
    state = 'menu'; objects = []; particles = []; floaters = []; trail = [];
    ui.pause.classList.add('hidden'); ui.over.classList.add('hidden'); ui.menu.classList.remove('hidden');
    ui.pauseBtn.disabled = true; updateHud();
  }

  function finishGame(reason) {
    if (state !== 'playing') return;
    state = 'over'; pointerDown = false; lastPointer = null; ui.pauseBtn.disabled = true;
    const isNew = score > bestScore;
    if (isNew) { bestScore = score; saveBest(bestScore); }
    ui.finalScore.textContent = String(score).padStart(4, '0');
    ui.finalBalls.textContent = ballsSliced;
    ui.finalCombo.textContent = `x${bestCombo}`;
    ui.finalLevel.textContent = String(level).padStart(2, '0');
    ui.newBest.classList.toggle('hidden', !isNew);
    ui.resultTitle.innerHTML = reason === 'danger' ? 'MATCH <span>OVER.</span>' : 'NICE <span>GAME!</span>';
    ui.resultDescription.textContent = reason === 'danger' ? 'The hazards got you this time. Reset, refocus and beat your score.' : 'The clock ran out. Great effort — can you set a new arena record?';
    ui.resultKicker.textContent = reason === 'danger' ? 'ALL LIVES USED' : 'FINAL MATCH REPORT';
    ui.resultSymbol.textContent = reason === 'danger' ? '⚠' : '✦';
    ui.over.classList.remove('hidden'); updateHud(); tone(190, .25, 'sawtooth', .03);
  }

  function setLevel(nextLevel) {
    if (nextLevel <= level) return;
    level = nextLevel; updateHud();
    ui.status.textContent = `LEVEL ${String(level).padStart(2, '0')} · PACE INCREASED`;
    showToast(`LEVEL UP! Level ${level} — the arena is getting faster.`, 2.3);
    tone(640 + level * 35, .14, 'sine', .035);
    window.setTimeout(() => { if (state === 'playing') ui.status.textContent = 'SLICE SPORTS BALLS · AVOID DANGER'; }, 1800);
  }

  function spawnWave() {
    const speedScale = 1 + (level - 1) * .105;
    const count = Math.random() < .23 ? 3 : (Math.random() < .7 ? 2 : 1);
    const baseX = rand(width * .2, width * .8);
    for (let i = 0; i < count; i++) {
      const hazardChance = Math.min(.25, .085 + (level - 1) * .018);
      const roll = Math.random();
      let kind = 'sport';
      if (roll < hazardChance) kind = Math.random() < .53 ? 'bomb' : 'iron';
      const type = kind === 'sport' ? pick(SPORT_TYPES) : kind;
      const radius = kind === 'shuttlecock' ? rand(24, 29) : kind === 'sport' ? rand(23, 29) : rand(27, 32);
      const x = clamp(baseX + (i - (count - 1) / 2) * rand(58, 84), radius + 14, width - radius - 14);
      const launch = rand(690, 790) * speedScale;
      objects.push({
        kind, type, x, y: height + radius + rand(6, 26),
        vx: rand(-125, 125) * speedScale, vy: -launch - (count > 1 ? Math.abs(i - (count - 1) / 2) * 24 : 0),
        r: radius, rot: rand(-.45, .45), spin: rand(-2.2, 2.2), age: 0, sliced: false, seed: rand(0, 10)
      });
    }
  }

  function segmentDistance(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, lenSq = dx * dx + dy * dy;
    if (!lenSq) return Math.hypot(px - ax, py - ay);
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function pointerPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onPointerDown(event) {
    if (state !== 'playing') return;
    event.preventDefault(); pointerDown = true; lastPointer = pointerPoint(event);
    trail.push({ x: lastPointer.x, y: lastPointer.y, age: 0 });
    try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
  }

  function onPointerMove(event) {
    if (!pointerDown || state !== 'playing') return;
    event.preventDefault();
    const point = pointerPoint(event);
    if (lastPointer && Math.hypot(point.x - lastPointer.x, point.y - lastPointer.y) > 1) {
      trail.push({ x: point.x, y: point.y, age: 0 });
      if (trail.length > 24) trail.shift();
      sliceAlong(lastPointer, point);
    }
    lastPointer = point;
  }

  function onPointerUp() { pointerDown = false; lastPointer = null; }

  function sliceAlong(a, b) {
    for (let i = objects.length - 1; i >= 0; i--) {
      const obj = objects[i];
      if (obj.sliced) continue;
      const hitRadius = obj.kind === 'shuttlecock' ? obj.r * .92 : obj.r * .88;
      if (segmentDistance(obj.x, obj.y, a.x, a.y, b.x, b.y) <= hitRadius) {
        obj.sliced = true;
        if (obj.kind === 'bomb' || obj.kind === 'iron') hitDanger(obj);
        else scoreSport(obj);
      }
    }
  }

  function burst(x, y, colors, amount = 15, force = 1) {
    for (let i = 0; i < amount; i++) {
      const angle = Math.PI * 2 * i / amount + rand(-.2, .2), speed = rand(65, 245) * force;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: rand(2, 5), color: pick(colors), life: rand(.35, .72), maxLife: .72, gravity: 280 });
    }
  }

  function floater(x, y, text, color = '#e8faff', size = 15) {
    floaters.push({ x, y, text, color, size, life: .9, maxLife: .9, vy: -48 });
  }

  function scoreSport(obj) {
    ballsSliced++;
    if (elapsed - lastSliceAt < 1.2) comboCount++; else comboCount = 1;
    lastSliceAt = elapsed;
    combo = clamp(1 + Math.floor((comboCount - 1) / 3), 1, 6);
    bestCombo = Math.max(bestCombo, combo);
    const points = 10 * combo;
    score += points;
    const colors = PALETTES[obj.type] || ['#b8e9ff', '#6fc5ee', '#3b78a8'];
    burst(obj.x, obj.y, colors, 15, 1.05);
    floater(obj.x, obj.y - 9, `+${points}${combo > 1 ? `  x${combo}` : ''}`, '#e2faff', 14);
    tone(420 + combo * 80, .065, 'triangle', .025);
    updateHud();
    if (ballsSliced === 10) showToast('10 sports balls sliced! You are in rhythm.', 2.2);
    if (comboCount > 0 && comboCount % 6 === 0) showToast(`Combo streak x${combo}! Keep it going.`, 1.8);
  }

  function hitDanger(obj) {
    lives = Math.max(0, lives - 1); comboCount = 0; combo = 1; screenShake = .34;
    const isBomb = obj.kind === 'bomb';
    burst(obj.x, obj.y, isBomb ? ['#ff4058', '#ff9a75', '#ffd16d', '#fff1df'] : ['#a8c4d8', '#ff5368', '#e5f3ff', '#607d96'], 26, 1.35);
    floater(obj.x, obj.y - 12, isBomb ? 'BOMB HIT!  -1 LIFE' : 'DANGER HIT!  -1 LIFE', '#ff8794', 14);
    ui.status.textContent = isBomb ? 'BOMB CONTACT · LIFE LOST' : 'IRON BALL CONTACT · LIFE LOST';
    flashDamage(); showToast(isBomb ? 'BOMB HIT! Stay clear of the explosive hazard.' : 'DANGER! The iron ball is a hazard — avoid it.', 2.2);
    tone(125, .22, 'sawtooth', .045); updateHud();
    if (lives <= 0) finishGame('danger');
    window.setTimeout(() => { if (state === 'playing') ui.status.textContent = 'SLICE SPORTS BALLS · AVOID DANGER'; }, 1500);
  }

  function missSport(obj) {
    lives = Math.max(0, lives - 1); comboCount = 0; combo = 1;
    floater(clamp(obj.x, 55, width - 55), height - 76, 'MISSED BALL  -1 LIFE', '#ff9ba5', 11);
    updateHud();
    if (lives <= 0) finishGame('danger');
  }

  function update(dt) {
    if (state !== 'playing') return;
    elapsed += dt; timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; updateHud(); finishGame('time'); return; }
    const nextLevel = Math.min(10, 1 + Math.floor(elapsed / 12));
    setLevel(nextLevel);
    if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) ui.toast.classList.remove('show'); }
    const speedScale = 1 + (level - 1) * .105;
    const spawnInterval = clamp(1.12 - (level - 1) * .075, .42, 1.12);
    spawnClock -= dt;
    if (spawnClock <= 0) { spawnWave(); spawnClock = spawnInterval * rand(.78, 1.15); }

    const gravity = 880 + (level - 1) * 24;
    for (let i = objects.length - 1; i >= 0; i--) {
      const obj = objects[i]; obj.age += dt; obj.x += obj.vx * dt; obj.y += obj.vy * dt; obj.vy += gravity * dt; obj.rot += obj.spin * dt;
      if (obj.sliced) { objects.splice(i, 1); continue; }
      if (obj.y - obj.r > height + 18) {
        if (obj.kind === 'sport') missSport(obj);
        objects.splice(i, 1);
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.vx *= .986;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; f.life -= dt; f.y += f.vy * dt; if (f.life <= 0) floaters.splice(i, 1); }
    for (let i = trail.length - 1; i >= 0; i--) { trail[i].age += dt; if (trail[i].age > .2) trail.splice(i, 1); }
    screenShake = Math.max(0, screenShake - dt);
    updateHud();
  }

  function drawArena(time) {
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, '#12334d'); g.addColorStop(.52, '#0b273b'); g.addColorStop(1, '#071624');
    ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(width * .5, height * .7, 10, width * .5, height * .7, height * .75);
    glow.addColorStop(0, 'rgba(53,160,192,.2)'); glow.addColorStop(1, 'rgba(15,52,77,0)'); ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height);
    // Stadium spotlights.
    for (let i = 0; i < 5; i++) {
      const x = width * (i / 4);
      ctx.fillStyle = 'rgba(164,230,255,.035)'; ctx.beginPath(); ctx.moveTo(x - 25, 0); ctx.lineTo(x + 25, 0); ctx.lineTo(x + 125, height * .76); ctx.lineTo(x - 125, height * .76); ctx.closePath(); ctx.fill();
    }
    // Arena floor curves.
    ctx.strokeStyle = 'rgba(133,208,239,.09)'; ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(width * .5, height * 1.03, width * (.24 + i * .13), height * (.15 + i * .045), 0, Math.PI, Math.PI * 2); ctx.stroke(); }
    ambient.forEach((d) => { const alpha = .12 + (Math.sin(time * d.speed + d.phase) + 1) * .09; ctx.fillStyle = `rgba(199,240,255,${alpha})`; ctx.beginPath(); ctx.arc(d.x + Math.sin(time * .18 + d.phase) * 5, d.y, d.r, 0, Math.PI * 2); ctx.fill(); });
    const floor = ctx.createLinearGradient(0, height * .72, 0, height); floor.addColorStop(0, 'rgba(11,40,55,0)'); floor.addColorStop(1, 'rgba(2,12,23,.38)'); ctx.fillStyle = floor; ctx.fillRect(0, height * .72, width, height * .28);
  }

  function drawBaseBall(obj, palette) {
    const r = obj.r;
    const grad = ctx.createRadialGradient(-r * .32, -r * .38, 2, r * .08, r * .1, r * 1.18);
    grad.addColorStop(0, palette[0]); grad.addColorStop(.62, palette[1]); grad.addColorStop(1, palette[2]);
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, r * .9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.26)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.ellipse(-r * .34, -r * .34, r * .13, r * .23, -.45, 0, Math.PI * 2); ctx.fill();
  }

  function polygon(points, fill, stroke = null, lineWidth = 1) {
    ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }

  function drawSport(obj) {
    const r = obj.r, palette = PALETTES[obj.type];
    ctx.save(); ctx.translate(obj.x, obj.y); ctx.rotate(obj.rot);
    ctx.shadowColor = 'rgba(0,0,0,.38)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 7;
    drawBaseBall(obj, palette); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    if (obj.type === 'football') {
      const p = [];
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; p.push([Math.cos(a) * r * .28, Math.sin(a) * r * .28]); }
      polygon(p, '#253346', 'rgba(255,255,255,.2)', .8);
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; ctx.save(); ctx.rotate(a); polygon([[0,-r*.48],[r*.12,-r*.68],[r*.29,-r*.56],[r*.23,-r*.38]], '#26394d'); ctx.restore(); }
    } else if (obj.type === 'cricket') {
      ctx.strokeStyle = '#ffe6df'; ctx.lineWidth = 2.1; ctx.beginPath(); ctx.ellipse(0, 0, r * .34, r * .82, .52, -.95, .95); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,245,238,.7)'; ctx.lineWidth = 1; for (let s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * r * .16, -r * .48); ctx.lineTo(s * r * .16, r * .48); ctx.stroke(); }
    } else if (obj.type === 'volleyball') {
      ctx.strokeStyle = 'rgba(43,92,148,.8)'; ctx.lineWidth = r * .16; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-r*.75,-r*.4); ctx.bezierCurveTo(-r*.2,-r*.1,r*.25,r*.5,r*.76,r*.42); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,194,66,.95)'; ctx.lineWidth = r * .14; ctx.beginPath(); ctx.moveTo(-r*.58,r*.62); ctx.bezierCurveTo(-r*.25,r*.08,r*.12,-r*.6,r*.64,-r*.65); ctx.stroke();
      ctx.strokeStyle = 'rgba(46,171,190,.9)'; ctx.lineWidth = r * .13; ctx.beginPath(); ctx.moveTo(-r*.82,r*.08); ctx.bezierCurveTo(-r*.18,r*.42,r*.18,-r*.35,r*.77,-r*.12); ctx.stroke();
    } else if (obj.type === 'baseball') {
      ctx.strokeStyle = '#d83c51'; ctx.lineWidth = 1.8;
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(side * r * .2, -r * .72); ctx.bezierCurveTo(side * r * .72, -r * .3, side * r * .72, r * .3, side * r * .2, r * .72); ctx.stroke(); for (let i = 0; i < 6; i++) { const y = -r * .5 + i * r * .2; ctx.beginPath(); ctx.moveTo(side * (r * .28 + Math.abs(y)*.18), y - 3); ctx.lineTo(side * (r * .38 + Math.abs(y)*.18), y + 2); ctx.stroke(); } }
    } else if (obj.type === 'shuttlecock') {
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, r*.52, r*.22, r*.11, 0, 0, Math.PI*2); ctx.fill();
      polygon([[-r*.2,r*.48],[-r*.62,-r*.38],[-r*.48,-r*.62],[-r*.26,-r*.46],[0,-r*.72],[r*.26,-r*.46],[r*.48,-r*.62],[r*.62,-r*.38],[r*.2,r*.48]], '#f4f8fb', '#b8c9d7', 1);
      ctx.strokeStyle = '#9aafbf'; ctx.lineWidth = 1; for (let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(i*r*.13,r*.34);ctx.lineTo(i*r*.18,-r*.48);ctx.stroke();}
      ctx.fillStyle = '#d4a66a'; ctx.beginPath(); ctx.ellipse(0,r*.48,r*.22,r*.16,0,0,Math.PI*2);ctx.fill();
    } else if (obj.type === 'tennis') {
      ctx.strokeStyle = '#faffdf'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(-r*.2,0,r*.62,-1.12,1.12); ctx.stroke(); ctx.beginPath(); ctx.arc(r*.2,0,r*.62,Math.PI-.98,Math.PI+.98); ctx.stroke();
    } else if (obj.type === 'pingpong') {
      ctx.strokeStyle = 'rgba(142,158,173,.48)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0,0,r*.78,-.7,.7); ctx.stroke();
    } else if (obj.type === 'golf') {
      ctx.fillStyle = 'rgba(120,145,165,.34)';
      for (let row=-2; row<=2; row++) for (let col=-2; col<=2; col++) { const x=col*r*.25+(Math.abs(row)%2)*r*.12, y=row*r*.24; if(x*x+y*y<r*r*.48){ctx.beginPath();ctx.arc(x,y,1.65,0,Math.PI*2);ctx.fill();} }
    }
    ctx.restore();
  }

  function drawBomb(obj, time) {
    const r = obj.r;
    ctx.save(); ctx.translate(obj.x, obj.y); ctx.rotate(obj.rot + Math.sin(time * 3 + obj.seed) * .06);
    ctx.shadowColor = 'rgba(255,36,62,.7)'; ctx.shadowBlur = 22;
    const g = ctx.createRadialGradient(-r*.3,-r*.38,2,0,0,r*1.1); g.addColorStop(0,'#586477');g.addColorStop(.45,'#202c3b');g.addColorStop(1,'#080e18');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0,0,r*.82,0,Math.PI*2); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = '#ff465e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0,0,r*.93,0,Math.PI*2); ctx.stroke();
    // Fuse and bright spark.
    ctx.strokeStyle = '#f6c77b'; ctx.lineWidth = 4; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(r*.12,-r*.75); ctx.quadraticCurveTo(r*.45,-r*1.18,r*.72,-r*1.02); ctx.stroke();
    ctx.fillStyle = '#ffef9b'; ctx.shadowColor = '#ff5a40'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(r*.76,-r*1.02,4+Math.sin(time*18)*1.4,0,Math.PI*2); ctx.fill(); ctx.shadowBlur=0;
    ctx.fillStyle = '#ff596c'; ctx.font = `900 ${r*.8}px ${getComputedStyle(document.body).fontFamily}`; ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('!',0,1);
    ctx.fillStyle = '#ffe5e8'; ctx.font = `800 ${Math.max(7,r*.24)}px ${getComputedStyle(document.body).fontFamily}`; ctx.fillText('BOMB',0,r*.52);
    ctx.restore();
  }

  function drawIron(obj, time) {
    const r = obj.r;
    ctx.save(); ctx.translate(obj.x,obj.y); ctx.rotate(obj.rot + Math.sin(time*2.4+obj.seed)*.04);
    ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=18;ctx.shadowOffsetY=7;
    const g=ctx.createRadialGradient(-r*.35,-r*.4,2,0,0,r*1.15);g.addColorStop(0,'#e0e9f1');g.addColorStop(.25,'#8799aa');g.addColorStop(.58,'#394b5d');g.addColorStop(1,'#111b27');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r*.84,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    // Bolts around the metal sphere make it read as a heavy iron hazard.
    for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.fillStyle='#d2dce4';ctx.beginPath();ctx.arc(Math.cos(a)*r*.76,Math.sin(a)*r*.76,r*.085,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#344454';ctx.lineWidth=1;ctx.stroke();}
    ctx.strokeStyle='rgba(235,244,251,.42)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(-r*.05,-r*.06,r*.58,-2.45,-.55);ctx.stroke();
    ctx.fillStyle='#8f1228';ctx.strokeStyle='#ff6578';ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect(-r*.78,-r*.19,r*1.56,r*.4,4);ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff5f5';ctx.font=`900 ${Math.max(8,r*.34)}px ${getComputedStyle(document.body).fontFamily}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('DANGER',0,1);
    ctx.restore();
  }

  function drawTrail() {
    if (trail.length < 2) return;
    for (let i=1;i<trail.length;i++) {
      const a=trail[i-1],b=trail[i],age=Math.max(a.age,b.age),alpha=clamp(1-age/.21,0,1)*(i/trail.length);
      ctx.strokeStyle=`rgba(116,235,255,${alpha*.78})`;ctx.lineWidth=2+(1-age/.21)*5;ctx.lineCap='round';ctx.shadowColor='rgba(92,220,255,.9)';ctx.shadowBlur=14;
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    }
    ctx.shadowBlur=0;
  }

  function drawEffects() {
    particles.forEach((p)=>{ctx.globalAlpha=clamp(p.life/p.maxLife,0,1);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r*(.5+p.life/p.maxLife*.5),0,Math.PI*2);ctx.fill();});
    ctx.globalAlpha=1;
    floaters.forEach((f)=>{ctx.globalAlpha=clamp(f.life/f.maxLife,0,1);ctx.fillStyle=f.color;ctx.font=`800 ${f.size}px ${getComputedStyle(document.body).fontFamily}`;ctx.textAlign='center';ctx.shadowColor='rgba(0,0,0,.5)';ctx.shadowBlur=6;ctx.fillText(f.text,f.x,f.y);});
    ctx.globalAlpha=1;ctx.shadowBlur=0;
  }

  function render(timestamp) {
    const time=timestamp/1000;ctx.save();
    if(screenShake>0)ctx.translate(rand(-6,6)*(screenShake/.34),rand(-4,4)*(screenShake/.34));
    drawArena(time);
    objects.forEach((obj)=>{if(obj.kind==='bomb')drawBomb(obj,time);else if(obj.kind==='iron')drawIron(obj,time);else drawSport(obj);});
    drawEffects();drawTrail();ctx.restore();
  }

  function loop(timestamp) {
    const dt=Math.min((timestamp-(lastFrame||timestamp))/1000,.034);lastFrame=timestamp;
    update(dt);render(timestamp);requestAnimationFrame(loop);
  }

  // Buttons, keyboard, and pointer controls.
  ui.start.addEventListener('click',startGame);ui.again.addEventListener('click',startGame);
  ui.pauseBtn.addEventListener('click',pauseGame);ui.resume.addEventListener('click',resumeGame);
  ui.pauseMenu.addEventListener('click',backToMenu);ui.overMenu.addEventListener('click',backToMenu);
  ui.help.addEventListener('click',()=>ui.helpModal.classList.remove('hidden'));
  ui.closeHelp.addEventListener('click',()=>ui.helpModal.classList.add('hidden'));
  ui.helpDone.addEventListener('click',()=>ui.helpModal.classList.add('hidden'));
  ui.helpModal.addEventListener('click',(event)=>{if(event.target===ui.helpModal)ui.helpModal.classList.add('hidden');});
  ui.sound.addEventListener('click',()=>{soundOn=!soundOn;ui.sound.textContent=soundOn?'♫':'♪̸';ui.sound.title=soundOn?'Sound on':'Sound off';ui.sound.setAttribute('aria-label',soundOn?'Turn sound off':'Turn sound on');if(soundOn){initAudio();tone(600,.07,'sine',.02);}});
  canvas.addEventListener('pointerdown',onPointerDown);canvas.addEventListener('pointermove',onPointerMove);
  canvas.addEventListener('pointerup',onPointerUp);canvas.addEventListener('pointercancel',onPointerUp);canvas.addEventListener('lostpointercapture',onPointerUp);
  window.addEventListener('keydown',(event)=>{
    if(event.key==='Escape'){
      if(!ui.helpModal.classList.contains('hidden'))ui.helpModal.classList.add('hidden');
      else if(state==='playing')pauseGame();else if(state==='paused')resumeGame();
    }
    if((event.key===' '||event.key==='Enter')&&state==='menu'&&ui.helpModal.classList.contains('hidden')&&event.target===document.body){event.preventDefault();startGame();}
  });
  if('ResizeObserver'in window)new ResizeObserver(resize).observe(stage);else window.addEventListener('resize',resize);
  resize();updateHud();requestAnimationFrame(loop);
})();
