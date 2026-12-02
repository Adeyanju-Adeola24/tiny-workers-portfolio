/* ===================================================================
   Tiny Workers Portfolio — the construction crew
   Plain JavaScript. No libraries. Every sprite, spark and sound is
   generated in code at runtime.
   =================================================================== */
(() => {
'use strict';

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp  = (a, b, p) => a + (b - a) * p;
const easeOut = p => 1 - Math.pow(1 - p, 3);
const easeIn  = p => p * p;
const easeIO  = p => (p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

const body   = document.body;
const html   = document.documentElement;
const fx     = $('#fx');
const ctx    = fx.getContext('2d');
const preview= $('#preview');
const pctx   = preview ? preview.getContext('2d') : null;

const PIX = 3;                       // px per sprite pixel

/* ------------------------------------------------------------------ */
/* sound engine — everything synthesised with the Web Audio API        */
/* ------------------------------------------------------------------ */
const Sound = {
  ac:null, master:null, muted:false, ready:false,

  init(){
    if(this.ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return;
    try{ this.ac = new AC(); }catch(e){ return; }
    this.master = this.ac.createGain();
    this.master.gain.value = .5;
    this.master.connect(this.ac.destination);
    this.ready = true;
  },
  resume(){ if(this.ac && this.ac.state === 'suspended') this.ac.resume(); },
  setMuted(m){ this.muted = m; },

  noiseBuf(dur){
    const n = Math.max(1, (this.ac.sampleRate * dur) | 0);
    const b = this.ac.createBuffer(1, n, this.ac.sampleRate);
    const d = b.getChannelData(0);
    for(let i=0;i<n;i++) d[i] = Math.random() * 2 - 1;
    return b;
  },
  tone(freq, dur, type, vol, slide){
    if(!this.ready || this.muted) return;
    const c = this.ac, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + .02);
  },
  noise(dur, vol, ftype, f1, f2){
    if(!this.ready || this.muted) return;
    const c = this.ac, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf(dur);
    const f = c.createBiquadFilter();
    f.type = ftype || 'bandpass';
    f.frequency.setValueAtTime(f1 || 1200, t);
    if(f2) f.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
    f.Q.value = 1;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s.stop(t + dur + .02);
  },

  clank(){ this.noise(.10,.26,'bandpass',2600,900); this.tone(520,.14,'square',.10,260); this.tone(910,.09,'triangle',.07); },
  step(){  this.noise(.035,.07,'lowpass',850); },
  ratchet(){ for(let i=0;i<4;i++) setTimeout(()=>this.noise(.025,.11,'bandpass',3200), i*52); },
  paint(){ this.noise(.55,.09,'bandpass',380,2100); },
  zap(){   this.tone(190,.15,'sawtooth',.11,48); this.noise(.13,.15,'highpass',2600); },
  stamp(){ this.tone(130,.18,'sine',.24,55); this.noise(.05,.13,'lowpass',650); },
  chime(){ [523.25,659.25,783.99,1046.5].forEach((f,i)=>setTimeout(()=>this.tone(f,.38,'triangle',.13), i*105)); },
  horn(){  this.tone(196,.55,'square',.09); this.tone(262,.55,'square',.07); },
  whistle(){ this.tone(880,.32,'sine',.08,1450); }
};

/* ------------------------------------------------------------------ */
/* timeline                                                            */
/* ------------------------------------------------------------------ */
const T = {
  march:      .25, marchEnd: 1.15,
  craneIn:    1.0,  cranePark: 2.7,
  dropStart:  3.2,  dropEnd: 4.65,
  nav:        4.9,  navStep: .16,
  eyebrow:    5.25, pass: 5.55, about: 5.85, stats: 6.1,
  weldA1:     6.7,  weldA2: 7.45,
  scrollProj: 8.1,
  carryStart: 9.25, carryStep: .62, carryTravel: 1.85,
  scrollStk: 15.9,
  chipStart:  17.2, chipStep: .13,
  paintStart: 18.8, paintDur: 5.0,
  scrollCnt: 24.0,
  weldB1:     25.4, weldB2: 26.25,
  scrollTop:  26.9,
  coatStart:  28.2, coatDur: 1.4,
  clock:      29.6,
  end:        32.6
};
const END = T.end;

/* ------------------------------------------------------------------ */
/* canvas setup                                                        */
/* ------------------------------------------------------------------ */
let W = 0, H = 0, DPR = 1;
function resize(){
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  fx.width = Math.round(W * DPR); fx.height = Math.round(H * DPR);
  fx.style.width = W + 'px'; fx.style.height = H + 'px';
  ctx.setTransform(DPR,0,0,DPR,0,0);
  ctx.imageSmoothingEnabled = false;
  if(preview){ preview.width = 220 * DPR; preview.height = 150 * DPR; pctx.setTransform(DPR,0,0,DPR,0,0); pctx.imageSmoothingEnabled = false; }
}
resize();
window.addEventListener('resize', () => { resize(); });

const floorY = () => H - 14;

/* ------------------------------------------------------------------ */
/* pixel worker                                                        */
/* ------------------------------------------------------------------ */
const SKINS  = ['#f0c8a0','#d9a066','#a9713d','#7a4a24'];
const VESTS  = ['#ffb800','#ff7a18','#4c8dff','#00d4a0','#ff5c7a','#e6e9ef','#8f6bff'];
const HELMS  = ['#ffd23f','#ff7a18','#4c8dff','#00d4a0','#e6e9ef','#ff5c7a'];

function drawWorker(c, x, y, o){
  const S = o.scale || PIX, dir = o.dir || 1, f = o.frame | 0;
  const pose = o.pose || 'idle';
  const moving = (pose === 'walk' || pose === 'carry');
  const sw = moving ? (f % 2 ? 1 : -1) : 0;
  const skin = o.skin, vest = o.vest, helm = o.helmet;
  const pants = '#2b3a55', boot = '#171b22';

  c.save();
  c.translate(Math.round(x), Math.round(y));
  if(dir < 0) c.scale(-1, 1);
  c.scale(S, S);
  const R = (wx, wy, ww, hh, col) => { c.fillStyle = col; c.fillRect(wx, wy, ww, hh); };

  const bob   = moving ? (f % 2 ? -1 : 0) : 0;
  const crouch = pose === 'weld' ? 4 : 0;
  const yb = bob + crouch;

  /* legs + boots */
  R(-3 + sw, -5 + yb, 2, 5, pants);
  R( 1 - sw, -5 + yb, 2, 5, pants);
  R(-4 + sw, -1 + yb, 3, 1, boot);
  R( 0 - sw, -1 + yb, 3, 1, boot);

  /* torso + hi-vis vest */
  R(-3, -11 + yb, 7, 6, vest);
  R(-3, -8 + yb, 7, 1, 'rgba(255,255,255,.45)');
  R(-3, -11 + yb, 1, 6, 'rgba(0,0,0,.18)');

  /* arms by pose */
  if(pose === 'carry'){
    R(-4, -15 + yb, 1, 6, skin);
    R( 4, -15 + yb, 1, 6, skin);
    R(-4, -20 + yb, 9, 5, o.cargo || '#ffb800');
    R(-4, -20 + yb, 9, 1, 'rgba(255,255,255,.35)');
    R(-4, -16 + yb, 9, 1, 'rgba(0,0,0,.25)');
  } else if(pose === 'paint'){
    R(-4, -10 + yb, 1, 5, skin);
    R( 4, -14 + yb, 1, 6, skin);
    R( 5, -19 + yb, 6, 2, o.roller || '#ffb800');
    R( 6, -17 + yb, 1, 2, '#8d99ad');
  } else if(pose === 'weld'){
    R(-4, -9 + yb, 1, 4, skin);
    R( 3, -8 + yb, 4, 1, skin);
    R( 7, -8 + yb, 4, 1, '#5a6578');
    R(10, -8 + yb, 1, 1, '#ff6a00');
  } else if(pose === 'clock'){
    R(-4, -10 + yb, 1, 5, skin);
    R( 4, -9 + yb, 3, 1, skin);
  } else if(moving){
    R(-4, -11 + yb, 1, 4, skin);
    R( 4, -9 + yb, 1, 4, skin);
  } else {
    R(-4, -10 + yb, 1, 5, skin);
    R( 4, -10 + yb, 1, 5, skin);
  }

  /* head + hard hat */
  R(-2, -15 + yb, 5, 4, skin);
  R( 1, -14 + yb, 1, 1, '#171b22');
  R(-3, -17 + yb, 7, 2, helm);
  R(-4, -15 + yb, 9, 1, helm);
  R(-3, -17 + yb, 7, 1, 'rgba(255,255,255,.35)');

  c.restore();
}

/* ------------------------------------------------------------------ */
/* crane                                                               */
/* ------------------------------------------------------------------ */
function drawCrane(c, baseX, tipX, cableLen, crateOn, jibY){
  const mastW = 11;
  const baseY = floorY();

  /* mast */
  c.fillStyle = '#3b4557';
  c.fillRect(baseX - mastW/2, jibY, mastW, baseY - jibY);
  c.strokeStyle = '#4e5a6e'; c.lineWidth = 2;
  for(let y = jibY + 18; y < baseY - 10; y += 34){
    c.beginPath();
    c.moveTo(baseX - mastW/2, y); c.lineTo(baseX + mastW/2, y + 17);
    c.moveTo(baseX + mastW/2, y); c.lineTo(baseX - mastW/2, y + 17);
    c.stroke();
  }
  /* jib */
  const jibLeft = Math.min(baseX - 76, tipX - 40);
  const jibRight = Math.max(baseX + 76, tipX + 40);
  c.fillStyle = '#ffb800';
  c.fillRect(jibLeft, jibY - 12, jibRight - jibLeft, 12);
  c.fillStyle = 'rgba(0,0,0,.18)';
  c.fillRect(jibLeft, jibY - 5, jibRight - jibLeft, 5);
  /* counterweight + cabin */
  c.fillStyle = '#59657a'; c.fillRect(baseX - 74, jibY - 2, 30, 24);
  c.fillStyle = '#4c8dff'; c.fillRect(baseX + 8, jibY - 32, 26, 20);
  c.fillStyle = '#8fd0ff'; c.fillRect(baseX + 11, jibY - 29, 20, 8);
  /* base */
  c.fillStyle = '#ffb800'; c.fillRect(baseX - 34, baseY - 22, 68, 13);
  c.fillStyle = '#171b22';
  c.fillRect(baseX - 28, baseY - 10, 15, 10);
  c.fillRect(baseX + 13, baseY - 10, 15, 10);
  /* cable */
  c.strokeStyle = '#9aa6b8'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(tipX, jibY - 12); c.lineTo(tipX, jibY - 12 + cableLen); c.stroke();

  /* payload crate */
  if(crateOn){
    const cw = 128, ch = 40, cy = jibY - 12 + cableLen;
    c.fillStyle = '#8a5a2b'; c.fillRect(tipX - cw/2, cy, cw, ch);
    c.fillStyle = '#a87036'; c.fillRect(tipX - cw/2 + 4, cy + 4, cw - 8, ch - 8);
    c.strokeStyle = '#5f3c1b'; c.lineWidth = 4;
    c.beginPath();
    c.moveTo(tipX - cw/2 + 6, cy + 5); c.lineTo(tipX + cw/2 - 6, cy + ch - 5);
    c.moveTo(tipX + cw/2 - 6, cy + 5); c.lineTo(tipX - cw/2 + 6, cy + ch - 5);
    c.stroke();
    c.fillStyle = '#ffb800'; c.fillRect(tipX - cw/2, cy + ch/2 - 3, cw, 6);
  }
}

/* ------------------------------------------------------------------ */
/* particles                                                           */
/* ------------------------------------------------------------------ */
let sparks = [], dust = [], confetti = [];
function spawnSpark(x, y, n){
  for(let i=0;i<n;i++){
    sparks.push({
      x, y,
      vx:(Math.random()-.5)*7,
      vy:-Math.random()*4-1,
      life:.3+Math.random()*.35,
      c:Math.random()>.5 ? '#ffd23f' : '#ff7a18'
    });
  }
}
function spawnDust(x, y, n){
  for(let i=0;i<n;i++){
    dust.push({x:x+(Math.random()-.5)*90, y, vx:(Math.random()-.5)*2.2, vy:-Math.random()*1.6-.3, life:.6+Math.random()*.5});
  }
}
function spawnConfetti(n){
  for(let i=0;i<n;i++){
    confetti.push({
      x:Math.random()*W, y:-20-Math.random()*120,
      vx:(Math.random()-.5)*2.4, vy:1.6+Math.random()*2.6,
      life:4+Math.random()*2,
      c:['#ffb800','#00d4a0','#4c8dff','#ff5c7a','#e6e9ef'][Math.random()*5|0],
      w:3+Math.random()*4
    });
  }
}
function stepParticles(dt){
  sparks.forEach(p=>{ p.x+=p.vx; p.y+=p.vy; p.vy+=18*dt; p.life-=dt; });
  sparks = sparks.filter(p=>p.life>0);
  dust.forEach(p=>{ p.x+=p.vx; p.y+=p.vy; p.vy+=1.2*dt; p.life-=dt; });
  dust = dust.filter(p=>p.life>0);
  confetti.forEach(p=>{ p.x+=p.vx; p.y+=p.vy; p.vx+=Math.sin(p.y*.05)*.05; p.life-=dt; });
  confetti = confetti.filter(p=>p.life>0);
}

/* ------------------------------------------------------------------ */
/* layout helpers — where things live on screen                        */
/* ------------------------------------------------------------------ */
const cards  = $$('#projectGrid .card');
const chips  = $$('#chips .chip');
const screws = $$('.nav nav .screw');
const welds  = ['#btnWork', '#btnGit', '#btnContact', '#btnRepos'].map(s => $(s));

function centerX(el){ const r = el.getBoundingClientRect(); return r.left + r.width/2; }
function topY(el){ return el.getBoundingClientRect().top; }

function homeX(i){ return 60 + i * ((W - 140) / 12); }

/* ------------------------------------------------------------------ */
/* camera (scripted scrolling)                                         */
/* ------------------------------------------------------------------ */
let scrollAnim = null;
function scrollTo(targetY, dur, startT){
  scrollAnim = { from: window.scrollY, to: targetY, start: startT, dur };
}
function updateScroll(t){
  if(!scrollAnim) return;
  const p = clamp((t - scrollAnim.start) / scrollAnim.dur, 0, 1);
  window.scrollTo(0, lerp(scrollAnim.from, scrollAnim.to, easeIO(p)));
  if(p >= 1) scrollAnim = null;
}
function sectionY(sel, offset = 90){
  const el = $(sel);
  if(!el) return 0;
  return clamp(el.getBoundingClientRect().top + window.scrollY - offset, 0, document.body.scrollHeight);
}

/* ------------------------------------------------------------------ */
/* build state                                                         */
/* ------------------------------------------------------------------ */
let elapsed = 0, running = false, stepIndex = 0, finished = false;
let cardsRevealed = new Set(), chipsRevealed = new Set(), painted = new Set();
let weldsDone = new Set(), clockStamped = new Set();
let frame = 0, lastTs = 0, walkTimer = 0;

const paintBand = $('#paintBand');
const progressBar = $('#progress i');
const workersTag = $('#workersTag b');

function reveal(el){ if(el && !el.classList.contains('on')) el.classList.add('on'); }
function paintEl(el){
  if(!el || painted.has(el)) return;
  painted.add(el);
  el.classList.add('painted');
}

/* ------- discrete timeline steps ------- */
const STEPS = [
  [0.0, () => { body.classList.remove('pre-build'); body.classList.add('building'); }],
  [T.craneIn, () => Sound.clank()],
  [T.dropStart, () => Sound.clank()],
  [T.dropEnd, () => { Sound.clank(); Sound.whistle(); reveal($('#heroTitle')); spawnDust(centerX($('#heroTitle')), topY($('#heroTitle')) + 30, 22); }],
  [T.nav, () => { screws.forEach((s,i) => setTimeout(()=>{ reveal(s); Sound.ratchet(); }, i * T.navStep * 1000)); }],
  [T.eyebrow, () => reveal($('#eyebrow'))],
  [T.pass,    () => reveal($('#passCard'))],
  [T.about,   () => reveal($('#aboutLine'))],
  [T.stats,   () => reveal($('#stats'))],
  [T.scrollProj, () => scrollTo(sectionY('#projects'), 1.35, elapsed)],
  [T.scrollStk,  () => scrollTo(sectionY('#stack'),   1.35, elapsed)],
  [T.scrollCnt,  () => scrollTo(sectionY('#contact'), 1.35, elapsed)],
  [T.scrollTop,  () => scrollTo(0, 1.5, elapsed)],
  [T.coatStart,  () => { paintBand.classList.remove('go'); void paintBand.offsetWidth; paintBand.classList.add('go'); Sound.paint(); }],
  [T.clock,      () => { Sound.horn(); }],
  [T.end,        () => finish()]
];

function runSteps(t){
  while(stepIndex < STEPS.length && t >= STEPS[stepIndex][0]){
    try{ STEPS[stepIndex][1](); }catch(e){}
    stepIndex++;
  }
}

/* ------------------------------------------------------------------ */
/* actor state machines                                                */
/* ------------------------------------------------------------------ */
function cardTarget(i){
  const el = cards[i]; if(!el) return W/2;
  const r = el.getBoundingClientRect();
  if(r.bottom < 90 || r.top > H - 70) return clamp(centerX(el), 60, W - 60);   // offscreen: stand in frame
  return clamp(centerX(el), 40, W - 40);
}

/* carrier i */
function carrierState(i, t){
  const start = T.carryStart + i * T.carryStep;
  const home  = homeX(i);
  if(t < T.march)       return { x:-60, pose:'walk', dir:1 };
  if(t < T.marchEnd)    return { x:lerp(-60, home, easeOut((t-T.march)/(T.marchEnd-T.march))), pose:'walk', dir:1 };
  if(t < start)         return { x:home, pose:'idle', dir:1 };
  if(t < start + T.carryTravel){
    const p = easeIO((t-start)/T.carryTravel);
    return { x:lerp(home, cardTarget(i), p), pose:'carry', dir:cardTarget(i) >= home ? 1 : -1 };
  }
  return { x:cardTarget(i), pose:'idle', dir:1 };
}

/* painter */
function painterState(t){
  const home = homeX(9);
  if(t < T.march)    return { x:-60, pose:'walk', dir:1 };
  if(t < T.marchEnd) return { x:lerp(-60, home, easeOut((t-T.march)/(T.marchEnd-T.march))), pose:'walk', dir:1 };
  if(t < T.paintStart) return { x:W - 40, pose:'idle', dir:-1 };
  if(t < T.paintStart + T.paintDur){
    const p = (t - T.paintStart) / T.paintDur;
    return { x:lerp(W + 50, -60, easeIn(p)), pose:'paint', dir:-1 };
  }
  return { x:-60, pose:'idle', dir:-1 };
}

/* welder — two stints */
function welderStint(t, enter, w1, w2, exit){
  const segs = [];
  const x1 = centerX(welds[w1]), x2 = centerX(welds[w2]);
  segs.push({ a:enter, b:w1 - .55, x0:W + 60, x1:x1, pose:'walk' });
  segs.push({ a:w1 - .55, b:w1 + .45, x0:x1, x1:x1, pose:'weld' });
  segs.push({ a:w1 + .45, b:w2 - .5, x0:x1, x1:x2, pose:'walk' });
  segs.push({ a:w2 - .5, b:w2 + .45, x0:x2, x1:x2, pose:'weld' });
  segs.push({ a:w2 + .45, b:exit, x0:x2, x1:W + 60, pose:'walk' });
  for(const s of segs){
    if(t >= s.a && t < s.b){
      const p = easeIO(clamp((t-s.a)/(s.b-s.a),0,1));
      return { x:lerp(s.x0, s.x1, p), pose:s.pose, work:(s.pose==='weld' && t > s.a + .12) };
    }
  }
  return null;
}
function welderState(t){
  const a = welderStint(t, 6.15, 0, 1, 8.05);
  if(a) return a;
  const b = welderStint(t, 24.6, 2, 3, 26.75);
  if(b) return b;
  return null;
}

/* electrician — wires the chips */
function sparkTargets(){
  return chips
    .map((c,i) => ({ el:c, i, x:centerX(c), y:topY(c) }))
    .sort((a,b) => a.x - b.x);
}
function electricianState(t){
  const home = homeX(10);
  if(t < T.march)    return { x:-60, pose:'walk', dir:1 };
  if(t < T.marchEnd) return { x:lerp(-60, home, easeOut((t-T.march)/(T.marchEnd-T.march))), pose:'walk', dir:1 };
  if(t < T.chipStart) return { x:W - 40, pose:'idle', dir:-1 };
  const tg = sparkTargets();
  if(!tg.length) return { x:W - 40, pose:'idle', dir:-1 };
  const first = tg[0].x, last = tg[tg.length-1].x;
  const dur = Math.max(2.4, tg.length * T.chipStep + 1.2);
  if(t > T.chipStart + dur) return { x:last, pose:'idle', dir:-1 };
  const p = clamp((t - T.chipStart) / dur, 0, 1);
  return { x:lerp(W + 40, first - 40, easeIn(p)), pose:'walk', dir:-1 };
}

/* clock-out station */
function stationX(){ return W - 92; }
function clockState(t, i, baseX){
  if(t < T.clock) return null;
  const arrive = T.clock + i * .22;
  const qx = stationX() - 46 - i * 26;
  if(t < arrive) return null;
  if(t < arrive + .75) return { x:lerp(baseX, qx, easeIO((t-arrive)/.75)), pose:'walk', dir:qx >= baseX ? 1 : -1 };
  if(t < arrive + 1.05) return { x:qx, pose:'clock', dir:-1, stamp:true };
  if(t < arrive + 2.4)  return { x:lerp(qx, -60, easeIn((t-arrive-1.05)/1.35)), pose:'walk', dir:-1 };
  return { x:-60, pose:'idle', dir:-1 };
}

/* ------------------------------------------------------------------ */
/* main render                                                         */
/* ------------------------------------------------------------------ */
function drawCrew(t){
  const crew = [];

  /* carriers */
  for(let i=0;i<cards.length;i++){
    const st = carrierState(i, t);
    crew.push(Object.assign({ id:'c'+i, skin:SKINS[i%SKINS.length], vest:VESTS[i%VESTS.length], helmet:HELMS[i%HELMS.length], cargo:['#ffb800','#00d4a0','#4c8dff','#ff5c7a'][i%4] }, st));
  }
  /* painter */
  crew.push(Object.assign({ id:'p', skin:SKINS[2], vest:'#00d4a0', helmet:'#e6e9ef', roller:'#ffb800' }, painterState(t)));
  /* electrician */
  crew.push(Object.assign({ id:'e', skin:SKINS[1], vest:'#4c8dff', helmet:'#ffd23f' }, electricianState(t)));
  /* welder */
  const w = welderState(t);
  if(w) crew.push(Object.assign({ id:'w', skin:SKINS[3], vest:'#ff7a18', helmet:'#ff5c7a' }, w));

  return crew;
}

function render(t, dt){
  ctx.clearRect(0, 0, W, H);

  /* --- crane + crate --- */
  const titleEl = $('#heroTitle');
  let crane = null;
  if(t >= T.craneIn && t < T.scrollProj){
    const p = easeOut(clamp((t - T.craneIn) / (T.cranePark - T.craneIn), 0, 1));
    const jibY = 74;
    const r = titleEl.getBoundingClientRect();
    const tipX = r.left + r.width/2;
    const sideLeft = tipX > 240;
    const baseTarget = sideLeft ? Math.max(70, tipX - 230) : Math.min(W - 70, tipX + 230);
    const baseX = lerp(baseTarget + (sideLeft ? -1 : 1) * (W + 420), baseTarget, p);
    let cableLen = 0, crateOn = false;
    if(t >= T.dropStart && t < T.dropEnd + .35){
      const dp = clamp((t - T.dropStart) / (T.dropEnd - T.dropStart), 0, 1);
      const targetLen = Math.max(30, r.top - jibY + 4);
      cableLen = lerp(6, targetLen, easeIn(dp));
      crateOn = true;
    }
    crane = { baseX, tipX, cableLen, crateOn, jibY };
  }
  if(crane) drawCrane(ctx, crane.baseX, crane.tipX, crane.cableLen, crane.crateOn, crane.jibY);

  /* --- crew --- */
  const crew = drawCrew(t);
  let onSite = 0;
  crew.forEach((w, idx) => {
    if(w.x < -50 || w.x > W + 50) return;
    onSite++;
    const base = w;
    let st = w;
    /* clock-out override */
    if(w.id[0] !== 'p' && w.id[0] !== 'e' && w.id[0] !== 'w' || w.id === 'p' || w.id === 'e'){
      const ci = w.id[0] === 'c' ? parseInt(w.id.slice(1),10) : (w.id === 'p' ? 20 : 21);
      const cs = clockState(t, ci, w.x);
      if(cs) st = Object.assign({}, w, cs);
    }
    const moving = st.pose === 'walk' || st.pose === 'carry';
    if(moving){
      walkTimer += dt;
      if(walkTimer > .16){ walkTimer = 0; frame++; }
    }
    drawWorker(ctx, st.x, floorY(), {
      skin:st.skin, vest:st.vest, helmet:st.helmet, cargo:st.cargo, roller:st.roller,
      pose:st.pose, dir:st.dir, frame:frame
    });

    /* welding sparks */
    if(st.pose === 'weld' && st.work){
      spawnSpark(st.x + 10 * (st.dir < 0 ? -1 : 1), floorY() - 27, 2);
    }
    /* time card */
    if(st.stamp){
      ctx.fillStyle = '#f2f4f8';
      ctx.fillRect(st.x + 6 * (st.dir < 0 ? -1 : 1), floorY() - 30, 14, 9);
      ctx.fillStyle = '#ff5c7a';
      ctx.fillRect(st.x + 8 * (st.dir < 0 ? -1 : 1), floorY() - 28, 6, 2);
    }
  });

  /* --- time station --- */
  if(t >= T.clock){
    const x = stationX(), y = floorY();
    ctx.fillStyle = '#3a4456'; ctx.fillRect(x - 26, y - 86, 52, 6);
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(x - 22, y - 80, 44, 46);
    ctx.fillStyle = '#6d451f'; ctx.fillRect(x - 22, y - 80, 44, 6);
    ctx.fillStyle = '#11151d'; ctx.fillRect(x - 14, y - 68, 28, 12);
    ctx.fillStyle = '#00d4a0'; ctx.fillRect(x - 10, y - 65, 20, 3);
    ctx.fillStyle = '#3a4456'; ctx.fillRect(x - 20, y - 34, 5, 34);
    ctx.fillRect(x + 15, y - 34, 5, 34);
  }

  /* --- particles --- */
  sparks.forEach(p => { ctx.globalAlpha = clamp(p.life * 2, 0, 1); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 3, 3); });
  dust.forEach(p => { ctx.globalAlpha = clamp(p.life * 1.4, 0, .5); ctx.fillStyle = '#8d99ad'; ctx.fillRect(p.x, p.y, 4, 4); });
  confetti.forEach(p => { ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.w, p.w * .6); });
  ctx.globalAlpha = 1;

  /* --- HUD counters --- */
  if(workersTag) workersTag.textContent = t >= T.clock ? 100 : Math.min(99, onSite + Math.floor(t * 2.4));
}

/* ------------------------------------------------------------------ */
/* continuous build logic (runs every frame)                           */
/* ------------------------------------------------------------------ */
function buildLogic(t, dt){
  /* cards arrive */
  for(let i=0;i<cards.length;i++){
    const start = T.carryStart + i * T.carryStep;
    if(t >= start + T.carryTravel && !cardsRevealed.has(cards[i])){
      cardsRevealed.add(cards[i]);
      reveal(cards[i]);
      Sound.clank();
    }
  }
  /* chips wired */
  const tg = sparkTargets();
  for(const c of tg){
    const idx = chips.indexOf(c.el);
    const at = T.chipStart + idx * T.chipStep;
    if(t >= at && !chipsRevealed.has(c.el)){
      chipsRevealed.add(c.el);
      reveal(c.el);
      Sound.zap();
      spawnSpark(c.x, c.y + 6, 4);
    }
  }
  /* welds */
  const weldTimes = [T.weldA1, T.weldA2, T.weldB1, T.weldB2];
  weldTimes.forEach((wt, i) => {
    if(t >= wt + .18 && !weldsDone.has(i)){
      weldsDone.add(i);
      reveal(welds[i]);
      Sound.zap();
      spawnSpark(centerX(welds[i]), topY(welds[i]) + 18, 10);
    }
  });
  /* painting sweep */
  if(t >= T.paintStart && t < T.paintStart + T.paintDur){
    const p = (t - T.paintStart) / T.paintDur;
    const px = lerp(W + 50, -60, easeIn(p));
    $$('[data-paint]').forEach(el => {
      if(painted.has(el)) return;
      const r = el.getBoundingClientRect();
      if(r.bottom < 0 || r.top > H) return;
      if(px > r.left + r.width * .35) paintEl(el);
    });
    if(!buildLogic._paintSfx || t - buildLogic._paintSfx > .7){
      buildLogic._paintSfx = t; Sound.paint();
    }
  }
  /* final coat — paints everything that is left */
  if(t >= T.coatStart && t < T.coatStart + T.coatDur){
    const p = (t - T.coatStart) / T.coatDur;
    const list = $$('[data-paint]').filter(el => !painted.has(el));
    const n = Math.ceil(list.length * p);
    for(let i=0;i<n;i++) paintEl(list[i]);
  }
  /* end */
  if(t >= END && !finished) finish();
}

function finish(){
  finished = true;
  running = false;
  body.classList.remove('building');
  body.classList.add('finished');
  $$('[data-paint]').forEach(paintEl);
  $$('.reveal').forEach(reveal);
  $$('.screw').forEach(reveal);
  $$('.chip').forEach(reveal);
  $$('.card').forEach(reveal);
  $$('.weld').forEach(reveal);
  reveal($('#heroTitle'));
  spawnConfetti(130);
  Sound.chime();
  window.scrollTo(0, 0);
  setTimeout(() => $('#stamp').classList.add('fade'), 4200);
}

/* ------------------------------------------------------------------ */
/* loop                                                                */
/* ------------------------------------------------------------------ */
function loop(ts){
  if(!running) return;
  const dt = Math.min(.05, (ts - lastTs) / 1000 || .016);
  lastTs = ts;
  elapsed += dt;
  runSteps(elapsed);
  updateScroll(elapsed);
  buildLogic(elapsed, dt);
  render(elapsed, dt);
  if(progressBar) progressBar.style.width = clamp(elapsed / END * 100, 0, 100) + '%';
  requestAnimationFrame(loop);
}

/* ------------------------------------------------------------------ */
/* start / skip / replay / mute                                        */
/* ------------------------------------------------------------------ */
function startBuild(fromTime){
  Sound.init(); Sound.resume();
  $('#startOverlay').classList.add('hide');
  body.classList.remove('pre-build');
  body.classList.add('building');
  elapsed = fromTime || 0;
  stepIndex = 0;
  runSteps(elapsed);
  running = true; lastTs = performance.now();
  requestAnimationFrame(loop);
}

function skipToEnd(){
  elapsed = END;
  runSteps(elapsed);
  buildLogic(elapsed, .016);
  finish();
}

$('#startBtn').addEventListener('click', () => startBuild(0));
document.addEventListener('keydown', e => {
  if(e.key === 'Enter' && !$('#startOverlay').classList.contains('hide')) startBuild(0);
  if(e.key === 'Escape' && running) skipToEnd();
  if(e.key.toLowerCase() === 'r' && finished) location.href = location.pathname + '?auto=1';
});
$('#skipBtn').addEventListener('click', skipToEnd);
$('#replayBtn').addEventListener('click', () => { location.href = location.pathname + '?auto=1'; });

const muteBtn = $('#muteBtn');
muteBtn.addEventListener('click', () => {
  Sound.setMuted(!Sound.muted);
  muteBtn.textContent = Sound.muted ? '🔇' : '🔊';
  if(!Sound.muted){ Sound.init(); Sound.resume(); Sound.step(); }
});
document.addEventListener('pointerdown', () => { Sound.init(); Sound.resume(); }, { once:true });

/* block user scrolling while the crew works */
['wheel','touchmove'].forEach(ev =>
  document.addEventListener(ev, e => { if(running) e.preventDefault(); }, { passive:false })
);
document.addEventListener('keydown', e => {
  if(running && ['ArrowDown','ArrowUp','PageDown','PageUp',' ','Home','End'].includes(e.key)) e.preventDefault();
});

/* ------------------------------------------------------------------ */
/* start-overlay preview: a tiny worker waving                         */
/* ------------------------------------------------------------------ */
function drawPreview(ts){
  if(!pctx) return;
  pctx.clearRect(0,0,220,150);
  /* ground */
  pctx.fillStyle = '#1b2230'; pctx.fillRect(0, 128, 220, 22);
  pctx.fillStyle = 'rgba(255,184,0,.55)';
  for(let x=0;x<220;x+=24) pctx.fillRect(x, 124, 12, 4);
  /* crane silhouette */
  pctx.fillStyle = '#ffb800';
  pctx.fillRect(150, 26, 60, 6);
  pctx.fillRect(150, 26, 5, 102);
  pctx.fillRect(136, 22, 24, 16);
  pctx.fillStyle = '#9aa6b8'; pctx.fillRect(196, 32, 2, 40);
  pctx.fillStyle = '#8a5a2b'; pctx.fillRect(186, 72, 24, 14);
  /* worker */
  const f = Math.floor(ts / 320) % 2;
  drawWorker(pctx, 66, 128, { skin:SKINS[1], vest:'#ffb800', helmet:'#ffd23f', pose:'idle', dir:1, frame:f, scale:2 });
  /* waving arm */
  pctx.fillStyle = SKINS[1];
  pctx.fillRect(78, 92 - (f?2:0), 5, 12);
  requestAnimationFrame(drawPreview);
}
if(pctx) requestAnimationFrame(drawPreview);

/* ------------------------------------------------------------------ */
/* autostart / deep-link (?auto=1, ?t=12 for a mid-build snapshot)    */
/* ------------------------------------------------------------------ */
const params = new URLSearchParams(location.search);

/* users who asked for less motion get the finished site straight away */
if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
  body.classList.remove('pre-build');
  body.classList.add('building');
  $$('[data-paint]').forEach(paintEl);
  $$('.reveal').forEach(reveal);
  $$('.screw').forEach(reveal);
  $$('.chip').forEach(reveal);
  $$('.card').forEach(reveal);
  $$('.weld').forEach(reveal);
  reveal($('#heroTitle'));
  body.classList.remove('building');
  body.classList.add('finished');
  $('#startOverlay').classList.add('hide');
  $('#stamp').classList.add('fade');
} else if(params.has('t')){
  const t = parseFloat(params.get('t')) || 0;
  body.classList.add('building');
  $('#startOverlay').classList.add('hide');
  elapsed = t; stepIndex = 0;
  runSteps(elapsed);
  running = true; lastTs = performance.now();
  requestAnimationFrame(loop);
} else if(params.has('auto')){
  setTimeout(() => startBuild(0), 120);
}

})();
