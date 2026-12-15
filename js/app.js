// ============================================================
// app.js (2.0) — Điều phối trải nghiệm không gian:
// cổng vào, nhãn portal neo 3D, chỉ mục thành viên,
// profile xuất hiện trong thế giới khi tiến gần nhân vật.
// ============================================================
import { MEMBERS, WORLDS, PROJECTS, TEAM } from './data/members.js';
import { Engine, prefersReducedMotion, isMobile } from './engine/engine.js';
import { AudioEngine } from './audio.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gsap = window.gsap || null;
const reduced = prefersReducedMotion();
if (reduced) document.body.classList.add('reduced-motion');

const audio = new AudioEngine();
const AUDIO_ROOTS = { hub: 110, chrome: 98, cosmic: 110, abandoned: 87.31, dream: 130.81, neon: 146.83 };

let engine = null;
let currentMember = null;
let transitioning = false;
let savedScroll = 0;
let lastClient = { x: innerWidth / 2, y: innerHeight / 2 };
const labelEls = new Map();

const memberById = (id) => MEMBERS.find((m) => m.id === id);
const worldOf = (m) => WORLDS[m.worldId];

// ---------- Nhãn portal neo trong không gian 3D ----------
function renderPortalLabels() {
  $('#portal-labels').innerHTML = MEMBERS.map((m) => {
    const w = worldOf(m);
    return `
    <button class="portal-label" type="button" style="--c:${w.accent}" data-label="${m.id}"
      aria-label="Bước qua cổng vào ${esc(w.name)} của ${esc(m.displayName)}">
      <span class="pl-dot"></span>
      <span class="pl-name">${esc(m.displayName)}</span>
      <span class="pl-world">World ${w.index}</span>
    </button>`;
  }).join('');
  $$('.portal-label').forEach((el) => labelEls.set(el.dataset.label, el));
}

function onPortalsFrame(items) {
  items.forEach((it) => {
    const el = labelEls.get(it.memberId);
    if (!el) return;
    if (!it.visible) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; return; }
    el.style.opacity = String(it.opacity ?? 1);
    el.style.pointerEvents = 'auto';
    el.style.transform = `translate(${it.x}px, ${it.y}px) translate(-50%, -50%) scale(${it.scale ?? 1})`;
  });
}

// ---------- Chỉ mục thành viên (editorial, không card) ----------
function renderMembers() {
  $('#member-list').innerHTML = MEMBERS.map((m, i) => {
    const w = worldOf(m);
    const zalo = m.socialLinks[0];
    return `
    <div class="index-row reveal" style="--c:${w.accent}">
      <span class="ir-num">${String(i + 1).padStart(2, '0')}</span>
      <div class="ir-info">
        <div class="ir-name">${esc(m.displayName)}</div>
        <div class="ir-world">World ${w.index} — ${esc(w.name)}${m.role ? ' · ' + esc(m.role) : ''}</div>
      </div>
      <img class="ir-avatar" src="${esc(m.avatar)}" alt="Avatar ${esc(m.displayName)}" loading="lazy">
      <div class="ir-actions">
        <button class="ir-link" type="button" data-enter="${m.id}">Bước vào ↗</button>
        ${zalo ? `<a class="ir-link sub" href="${esc(zalo.url)}" target="_blank" rel="noopener noreferrer">Zalo</a>` : ''}
      </div>
    </div>`;
  }).join('');
}

// ---------- Projects: chỉ dự án thật nếu có ----------
function renderProjects() {
  const area = $('#project-area');
  if (!PROJECTS.length) {
    area.innerHTML = `
      <div class="projects-empty reveal">
        <div class="pe-big">Chưa có triển lãm<br>công khai.</div>
        <p>Khi Liminal Team có dự án chính thức, chúng sẽ xuất hiện tại đây như một phòng trưng bày
        trong đa vũ trụ — không bịa đặt hạng mục. Hiện tại, hãy khám phá sáu thế giới thành viên
        hoặc kết nối trực tiếp qua mục Liên hệ.</p>
      </div>`;
    return;
  }
  area.innerHTML = `<div class="project-list">${PROJECTS.map((p) => `
    <a class="project-row" href="${esc(p.url || '#')}" target="_blank" rel="noopener noreferrer">
      <span class="pr-name">${esc(p.name)}</span>
      <span class="pr-tech">${esc((p.tech || []).join(' · '))} ↗</span>
    </a>`).join('')}</div>`;
}

// ---------- Contact: hàng editorial, ẩn số điện thoại ----------
function renderContacts() {
  $('#contact-grid').innerHTML = MEMBERS.map((m) => {
    const zalo = m.socialLinks[0];
    if (!zalo) return '';
    const w = worldOf(m);
    return `
    <a class="contact-row" href="${esc(zalo.url)}" target="_blank" rel="noopener noreferrer"
       aria-label="Kết nối Zalo với ${esc(m.displayName)}">
      <img class="avatar" src="${esc(m.avatar)}" alt="Avatar ${esc(m.displayName)}" loading="lazy">
      <span><span class="cr-name">${esc(m.displayName)}</span>
      <span class="cr-world">World ${w.index} · ${esc(w.name)}</span></span>
      <img class="cr-zalo" src="zl.png" alt="" aria-hidden="true">
    </a>`;
  }).join('');
}

// ---------- Khối profile TRONG thế giới (neo góc, xuất hiện khi tiến gần) ----------
function renderWorldBlock(m) {
  const w = worldOf(m);
  const anim = (i) => `class="wv-anim" style="animation-delay:${0.45 + i * 0.13}s"`;
  const parts = [];
  parts.push(`<img class="wv-dom-avatar" src="${esc(m.avatar)}" alt="Avatar ${esc(m.displayName)}">`);
  parts.push(`
    <div ${anim(0)}>
      <div class="wv-kicker">World ${w.index} — ${esc(w.name)}</div>
      <h2 class="wv-name">${esc(m.displayName)}</h2>
      <div class="wv-role">${esc(m.role || 'Member · Liminal Team')}</div>
    </div>`);
  parts.push(`<p class="wv-world-desc" ${anim(1)}>${esc(w.description)}</p>`);
  if (m.description) parts.push(`<p class="wv-desc" ${anim(2)}>${esc(m.description)}</p>`);
  if (m.skills?.length) {
    parts.push(`<div class="wv-skills" ${anim(3)}>${m.skills.map((s) => `<span class="wv-skill">${esc(s)}</span>`).join('')}</div>`);
  }
  if (m.projects?.length) {
    parts.push(`<div class="wv-links" ${anim(4)}>${m.projects.map((p) => `
      <a class="wv-link" href="${esc(p.url || '#')}" target="_blank" rel="noopener noreferrer">${esc(p.name)} <span class="wl-hint">↗</span></a>`).join('')}</div>`);
  }
  if (m.socialLinks?.length) {
    parts.push(`<div class="wv-links" ${anim(5)}>${m.socialLinks.map((s) => `
      <a class="wv-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(s.label)} của ${esc(m.displayName)}">
        <img src="zl.png" alt="" aria-hidden="true">${esc(s.label)} <span class="wl-hint">Nhấn để kết nối ↗</span>
      </a>`).join('')}</div>`);
  }
  parts.push(`<div ${anim(6)} style="margin-top:18px;font-size:.72rem;font-weight:600;letter-spacing:.14em;color:var(--ink3)">${esc(TEAM.copyright)} · Liminal Multiverse</div>`);
  $('#wv-block').innerHTML = parts.join('');
  $('#wv-watermark').textContent = w.name;
}

function setAccent(m) {
  const w = m ? worldOf(m) : null;
  document.documentElement.style.setProperty('--acc', w ? w.accent : '#67e8f9');
  document.documentElement.style.setProperty('--acc2', w ? w.accent2 : '#e8eef7');
}

// ---------- Vào / ra thế giới ----------
const flash = (on) => $('#flash').classList.toggle('on', on);

function enterWorld(memberId, { viaPortalHit = null } = {}) {
  const m = memberById(memberId);
  if (!m || transitioning) return;
  transitioning = true;
  audio.whoosh();
  const doLoad = () => {
    flash(true);
    setTimeout(() => {
      engine?.loadWorld(m.worldId);
      currentMember = m;
      setAccent(m);
      renderWorldBlock(m);
      savedScroll = scrollY;
      document.documentElement.style.overflow = 'hidden'; // khóa cuộn trang nền khi đang trong world
      document.body.classList.add('in-world');
      document.body.classList.remove('menu-open');
      if (audio.enabled) audio.retune(AUDIO_ROOTS[m.worldId] || 110);
      history.replaceState(null, '', `#world/${m.id}`);
      flash(false);
      transitioning = false;
    }, reduced ? 30 : 420);
  };
  if (viaPortalHit && engine?.available && !reduced) {
    const p = engine.portalPos(viaPortalHit);
    const target = p.clone(); target.z += 1.6; target.y = p.y;
    engine.flyTo(target, p, 1.05, doLoad);
  } else doLoad();
}

function exitWorld() {
  if (!currentMember || transitioning) return;
  transitioning = true;
  audio.whoosh();
  flash(true);
  setTimeout(() => {
    const backMember = currentMember;
    engine?.loadWorld('hub');
    const hit = engine?.current?.portals?.find((h) => h.userData.memberId === backMember.id);
    currentMember = null;
    setAccent(null);
    document.body.classList.remove('in-world');
    document.documentElement.style.overflow = '';
    window.scrollTo({ top: savedScroll, behavior: 'auto' });
    history.replaceState(null, '', '#multiverse');
    if (audio.enabled) audio.retune(AUDIO_ROOTS.hub);
    if (hit && engine?.available && !reduced) {
      const p = engine.portalPos(hit);
      engine.camera.position.set(p.x, p.y, p.z + 3.2);
      engine.camera.lookAt(p);
      flash(false);
      engine.flyTo(engine.current.cameraPos, engine.current.lookAt, 1.5, () => { transitioning = false; });
    } else { flash(false); transitioning = false; }
  }, reduced ? 30 : 420);
}

function stepWorld(dir) {
  if (!currentMember || transitioning) return;
  const idx = MEMBERS.findIndex((m) => m.id === currentMember.id);
  const next = MEMBERS[(idx + dir + MEMBERS.length) % MEMBERS.length];
  audio.whoosh();
  transitioning = true;
  flash(true);
  setTimeout(() => {
    engine?.loadWorld(next.worldId);
    currentMember = next;
    setAccent(next);
    renderWorldBlock(next);
    if (audio.enabled) audio.retune(AUDIO_ROOTS[next.worldId] || 110);
    history.replaceState(null, '', `#world/${next.id}`);
    flash(false);
    transitioning = false;
  }, reduced ? 30 : 420);
}

// ---------- Engine ----------
function initEngine() {
  engine = new Engine($('#gl'), {
    onFallback: () => {
      document.body.classList.add('webgl-failed');
      labelEls.forEach((el) => { el.style.opacity = '0'; el.style.pointerEvents = 'none'; });
    },
    onRestored: () => document.body.classList.remove('webgl-failed'),
    onHoverPortal: (hit) => showTooltip(hit),
    onClickPortal: (hit) => enterWorld(hit.userData.memberId, { viaPortalHit: hit }),
    onPortalsFrame: (items) => onPortalsFrame(items),
  });
  if (engine.available) engine.loadWorld('hub');
  window.__liminalEngine = engine; // debug/QA hook
}

const tooltip = $('#portal-tooltip');
function showTooltip(hit) {
  if (!hit || document.body.classList.contains('in-world') || document.body.classList.contains('webgl-failed')) { tooltip.classList.remove('show'); return; }
  const m = memberById(hit.userData.memberId);
  if (!m) return;
  $('#tt-name').textContent = m.displayName;
  $('#tt-world').textContent = 'World ' + worldOf(m).index + ' — ' + worldOf(m).name + ' · Bước vào →';
  tooltip.style.left = lastClient.x + 'px';
  tooltip.style.top = lastClient.y + 'px';
  tooltip.classList.add('show');
}
addEventListener('pointermove', (e) => {
  lastClient = { x: e.clientX, y: e.clientY };
  if (tooltip.classList.contains('show')) { tooltip.style.left = e.clientX + 'px'; tooltip.style.top = e.clientY + 'px'; }
}, { passive: true });

// ---------- Intro ----------
function finishIntro() {
  const intro = $('#intro');
  if (intro.classList.contains('done')) return;
  intro.classList.add('done');
  try { sessionStorage.setItem('liminal-visited', '1'); } catch {}
  revealHero();
  checkHashWorld();
}
function revealHero() {
  if (!gsap || reduced) return;
  gsap.fromTo('.reveal-hero', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 1, stagger: 0.12, ease: 'power3.out', delay: 0.15 });
}
function runIntro() {
  const titleEl = $('#intro-title');
  'LIMINAL'.split('').forEach((ch) => { const s = document.createElement('span'); s.textContent = ch; titleEl.appendChild(s); });
  let visited = false;
  try { visited = sessionStorage.getItem('liminal-visited') === '1'; } catch {}
  if (visited || reduced || !gsap) { finishIntro(); return; }
  gsap.timeline()
    .to('#intro-title span', { opacity: 1, y: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out' })
    .to('#intro-fill', { width: '100%', duration: 1.3, ease: 'power2.inOut' }, '-=0.45')
    .add(finishIntro, '+=0.15');
}
$('#intro-skip').addEventListener('click', finishIntro);
function checkHashWorld() {
  const match = location.hash.match(/^#world\/(.+)$/);
  if (match && memberById(match[1])) enterWorld(match[1]);
}

// ---------- Navigation / scroll ----------
function initNav() {
  const nav = $('#nav');
  addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', scrollY > 40);
    document.body.classList.toggle('past-hub', scrollY > innerHeight * 1.45);
    // Nhãn portal chỉ hiện khi đang tiến vào vùng Hub (không đè lên Hero lúc đầu)
    document.body.classList.toggle('show-labels', scrollY > innerHeight * 0.32);
    if (engine?.available && !document.body.classList.contains('in-world')) {
      engine.scrollDrift = Math.min(1, scrollY / (innerHeight * 1.1));
    }
  }, { passive: true });
  $('#burger').addEventListener('click', () => { document.body.classList.toggle('menu-open'); audio.blip(); });
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.startsWith('#world/')) return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      document.body.classList.remove('menu-open');
      if (document.body.classList.contains('in-world')) {
        exitWorld();
        setTimeout(() => target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }), reduced ? 50 : 1300);
      } else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      history.replaceState(null, '', id);
    });
  });
  const links = $$('.nav-links a[data-nav]');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) links.forEach((l) => l.classList.toggle('active', l.dataset.nav === en.target.id)); });
  }, { rootMargin: '-38% 0px -52% 0px' });
  ['home', 'multiverse', 'members', 'projects', 'about', 'contact'].forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
}

// ---------- Reveal on scroll ----------
function initReveal() {
  const targets = $$('.reveal');
  if (!gsap || reduced) { targets.forEach((el) => { el.style.opacity = 1; el.style.transform = 'none'; }); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (!en.isIntersecting) return; gsap.to(en.target, { opacity: 1, y: 0, duration: 0.95, ease: 'power3.out' }); io.unobserve(en.target); });
  }, { threshold: 0.12 });
  targets.forEach((el) => io.observe(el));
}

// ---------- Magnetic (desktop) ----------
function initMagnetic() {
  if (!gsap || reduced || isMobile()) return;
  $$('.magnetic').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.16, y: (e.clientY - r.top - r.height / 2) * 0.26, duration: 0.4, ease: 'power3.out' });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1,0.45)' }));
  });
}

// ---------- Audio ----------
function initAudio() {
  const btn = $('#audio-toggle'), ctl = $('#audio-ctl'), vol = $('#audio-volume');
  btn.addEventListener('click', () => {
    const on = audio.toggle(!audio.enabled, AUDIO_ROOTS.hub);
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
    ctl.classList.toggle('open', on);
  });
  vol.addEventListener('input', () => audio.setVolume(vol.value / 100));
  ctl.addEventListener('pointerenter', () => { if (!isMobile()) ctl.classList.add('open'); });
}

// ---------- Events ----------
function initEvents() {
  document.addEventListener('click', (e) => {
    const enter = e.target.closest('[data-enter]');
    if (enter) { audio.blip(); enterWorld(enter.dataset.enter); return; }
    const label = e.target.closest('[data-label]');
    if (label) {
      audio.blip();
      const hit = engine?.current?.portals?.find((h) => h.userData.memberId === label.dataset.label);
      enterWorld(label.dataset.label, { viaPortalHit: hit || null });
    }
  });
  $('#wv-back').addEventListener('click', () => { audio.blip(); exitWorld(); });
  $('#wv-prev').addEventListener('click', () => stepWorld(-1));
  $('#wv-next').addEventListener('click', () => stepWorld(1));
  addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('in-world')) return;
    if (e.key === 'Escape') exitWorld();
    if (e.key === 'ArrowLeft') stepWorld(-1);
    if (e.key === 'ArrowRight') stepWorld(1);
  });
}

// ---------- Boot ----------
renderPortalLabels();
renderMembers();
renderProjects();
renderContacts();
initEngine();
initNav();
initReveal();
initMagnetic();
initAudio();
initEvents();
runIntro();
