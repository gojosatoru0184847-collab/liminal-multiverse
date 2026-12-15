// ============================================================
// app.js — Điều phối trải nghiệm: render giao diện từ dữ liệu,
// intro, navigation, vào/ra từng thế giới, audio, fallback.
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
let lastClient = { x: innerWidth / 2, y: innerHeight / 2 };

const memberById = (id) => MEMBERS.find((m) => m.id === id);
const worldOf = (m) => WORLDS[m.worldId];

// ---------- Render: Portal cards (Hub) ----------
function renderPortalCards() {
  $('#portal-grid').innerHTML = MEMBERS.map((m) => {
    const w = worldOf(m);
    return `
    <button class="portal-card" type="button" style="--c:${w.accent}" data-enter="${m.id}"
      aria-label="Bước vào ${esc(w.name)} của ${esc(m.displayName)}">
      <span class="pc-ring" aria-hidden="true"></span>
      <span class="pc-index">WORLD ${w.index}</span>
      <img class="pc-avatar" src="${esc(m.avatar)}" alt="Avatar ${esc(m.displayName)}" loading="lazy">
      <span class="pc-name" style="display:block">${esc(m.displayName)}</span>
      <span class="pc-world" style="display:block">${esc(w.name)}</span>
      <span class="pc-enter">Enter World <span class="arr">→</span></span>
    </button>`;
  }).join('');
}

// ---------- Render: Member list ----------
function renderMembers() {
  $('#member-list').innerHTML = MEMBERS.map((m, i) => {
    const w = worldOf(m);
    const zalo = m.socialLinks[0];
    return `
    <div class="member-row reveal" style="--c:${w.accent}">
      <span class="mr-index">${String(i + 1).padStart(2, '0')}</span>
      <img class="mr-avatar" src="${esc(m.avatar)}" alt="Avatar ${esc(m.displayName)}" loading="lazy">
      <div class="mr-info">
        <div class="mr-name">${esc(m.displayName)}</div>
        <div class="mr-world">World ${w.index} — ${esc(w.name)}${m.role ? ' · ' + esc(m.role) : ''}</div>
      </div>
      <div class="mr-actions">
        <button class="chip-btn solid" type="button" data-enter="${m.id}">Enter World</button>
        ${zalo ? `<a class="chip-btn" href="${esc(zalo.url)}" target="_blank" rel="noopener noreferrer">Zalo ↗</a>` : ''}
      </div>
    </div>`;
  }).join('');
}

// ---------- Render: Projects (chỉ dự án thật) ----------
function renderProjects() {
  const area = $('#project-area');
  if (!PROJECTS.length) {
    area.innerHTML = `
      <div class="empty-state reveal">
        <div class="es-icon" aria-hidden="true">◎</div>
        <h3 style="font-family:var(--font-display);letter-spacing:.06em">Chưa có dự án công khai</h3>
        <p>Phần triển lãm này sẽ hiển thị các dự án thật của Liminal Team khi có dữ liệu.
        Hiện tại, hãy khám phá các thế giới thành viên hoặc kết nối trực tiếp qua Zalo ở mục Contact.</p>
      </div>`;
    return;
  }
  area.innerHTML = `<div class="portal-grid">${PROJECTS.map((p) => `
    <a class="portal-card" href="${esc(p.url || '#')}" target="_blank" rel="noopener noreferrer" style="--c:#9fd8ff;text-decoration:none">
      ${p.image ? `<img class="pc-avatar" src="${esc(p.image)}" alt="${esc(p.name)}">` : ''}
      <span class="pc-name" style="display:block">${esc(p.name)}</span>
      <span class="pc-world" style="display:block">${esc((p.tech || []).join(' · '))}</span>
      <span class="pc-enter">View Project <span class="arr">→</span></span>
    </a>`).join('')}</div>`;
}

// ---------- Render: Contact ----------
function renderContacts() {
  $('#contact-grid').innerHTML = MEMBERS.map((m) => {
    const zalo = m.socialLinks[0];
    if (!zalo) return '';
    const w = worldOf(m);
    return `
    <a class="contact-link" href="${esc(zalo.url)}" target="_blank" rel="noopener noreferrer"
       aria-label="Kết nối Zalo với ${esc(m.displayName)}">
      <img src="${esc(m.avatar)}" alt="Avatar ${esc(m.displayName)}" loading="lazy">
      <span><span class="cl-name" style="display:block">${esc(m.displayName)}</span>
      <span class="cl-sub">World ${w.index} · ${esc(w.name)}</span></span>
      <img class="cl-zalo" src="zl.png" alt="" aria-hidden="true">
    </a>`;
  }).join('');
}

// ---------- Render: Profile trong thế giới ----------
function renderProfile(m) {
  const w = worldOf(m);
  const anim = (i) => `class="pp-anim" style="animation-delay:${0.08 + i * 0.09}s"`;
  const parts = [];
  parts.push(`
    <div ${anim(0)}>
      <div class="pp-world">World ${w.index} — ${esc(w.name)}</div>
      <div class="pp-avatar-wrap">
        <div class="pp-avatar-ring"></div>
        <img class="pp-avatar" src="${esc(m.avatar)}" alt="Chân dung holographic của ${esc(m.displayName)}">
      </div>
      <h2 class="pp-name">${esc(m.displayName)}</h2>
      <div class="pp-role">${esc(m.role || 'Member · Liminal Team')}</div>
    </div>`);

  if (m.description) parts.push(`<p class="pp-desc" ${anim(1)}>${esc(m.description)}</p>`);

  parts.push(`
    <div class="pp-sec" ${anim(2)}>
      <div class="pp-sec-title">About this world</div>
      <p class="pp-world-desc">${esc(w.description)}</p>
    </div>`);

  if (m.skills?.length) {
    parts.push(`
      <div class="pp-sec" ${anim(3)}>
        <div class="pp-sec-title">Skills</div>
        <div class="skill-chips">${m.skills.map((s) => `<span class="skill-chip">${esc(s)}</span>`).join('')}</div>
      </div>`);
  }

  if (m.projects?.length) {
    parts.push(`
      <div class="pp-sec" ${anim(4)}>
        <div class="pp-sec-title">Projects</div>
        ${m.projects.map((p) => `
          <div class="pp-project"><a href="${esc(p.url || '#')}" target="_blank" rel="noopener noreferrer">
            <span><strong>${esc(p.name)}</strong>${p.description ? `<small>${esc(p.description)}</small>` : ''}</span><span>↗</span>
          </a></div>`).join('')}
      </div>`);
  }

  if (m.socialLinks?.length) {
    parts.push(`
      <div class="pp-sec" ${anim(5)}>
        <div class="pp-sec-title">Connect</div>
        <div class="pp-social">
          ${m.socialLinks.map((s) => `
            <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(s.label)} của ${esc(m.displayName)}">
              <img class="ps-ico" src="zl.png" alt="" aria-hidden="true">
              <span class="ps-label">${esc(s.label)}</span>
              <span class="ps-url">Nhấn để kết nối ↗</span>
            </a>`).join('')}
        </div>
      </div>`);
  }

  parts.push(`<div class="pp-sec" ${anim(6)}><div class="pp-world-desc" style="border:none;padding:0;color:var(--ink3);font-size:.78rem">${esc(TEAM.copyright)} · Liminal Multiverse</div></div>`);
  $('#profile-panel').innerHTML = parts.join('');
  $('#wv-watermark').textContent = w.name;
  $('#profile-panel').scrollTop = 0;
}

function setAccent(m) {
  const w = m ? worldOf(m) : null;
  document.documentElement.style.setProperty('--acc', w ? w.accent : '#9fd8ff');
  document.documentElement.style.setProperty('--acc2', w ? w.accent2 : '#e8eef7');
}

// ---------- Vào / ra thế giới ----------
function flash(on) { $('#flash').classList.toggle('on', on); }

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
      renderProfile(m);
      document.body.classList.add('in-world');
      document.body.classList.remove('menu-open');
      if (audio.enabled) audio.retune(AUDIO_ROOTS[m.worldId] || 110);
      history.replaceState(null, '', `#world/${m.id}`);
      flash(false);
      transitioning = false;
    }, reduced ? 30 : 420);
  };

  if (viaPortalHit && engine?.available && !reduced) {
    // Camera tiến về phía portal như đi xuyên cổng
    const p = engine.portalPos(viaPortalHit);
    const target = p.clone(); target.z += 1.6; target.y = p.y;
    engine.flyTo(target, p, 1.05, doLoad);
  } else {
    doLoad();
  }
}

function exitWorld() {
  if (!currentMember || transitioning) return;
  transitioning = true;
  audio.whoosh();
  flash(true);
  setTimeout(() => {
    const backMember = currentMember;
    engine?.loadWorld('hub');
    // Đặt camera ngay trước portal vừa rời, rồi lùi về vị trí Hub mặc định
    const hit = engine?.current?.portals?.find((h) => h.userData.memberId === backMember.id);
    currentMember = null;
    setAccent(null);
    document.body.classList.remove('in-world');
    history.replaceState(null, '', '#multiverse');
    if (audio.enabled) audio.retune(AUDIO_ROOTS.hub);
    if (hit && engine?.available && !reduced) {
      const p = engine.portalPos(hit);
      engine.camera.position.set(p.x, p.y, p.z + 3.2);
      engine.camera.lookAt(p);
      flash(false);
      engine.flyTo(engine.current.cameraPos, engine.current.lookAt, 1.5, () => { transitioning = false; });
    } else {
      flash(false);
      transitioning = false;
    }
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
    renderProfile(next);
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
      const note = $('#hub-note-text');
      if (note) note.textContent = 'Thiết bị chưa hỗ trợ WebGL — hãy chọn một thế giới trong danh sách bên dưới';
    },
    onHoverPortal: (hit) => showTooltip(hit),
    onClickPortal: (hit) => enterWorld(hit.userData.memberId, { viaPortalHit: hit }),
    onRestored: () => document.body.classList.remove('webgl-failed'),
  });
  if (engine.available) engine.loadWorld('hub');
  window.__liminalEngine = engine; // debug/QA hook
}

const tooltip = $('#portal-tooltip');
function showTooltip(hit) {
  if (!hit || document.body.classList.contains('in-world')) { tooltip.classList.remove('show'); return; }
  const m = memberById(hit.userData.memberId);
  if (!m) return;
  $('#tt-name').textContent = m.displayName;
  $('#tt-world').textContent = 'World ' + worldOf(m).index + ' — ' + worldOf(m).name + ' · Enter →';
  tooltip.style.left = lastClient.x + 'px';
  tooltip.style.top = lastClient.y + 'px';
  tooltip.classList.add('show');
}
addEventListener('pointermove', (e) => {
  lastClient = { x: e.clientX, y: e.clientY };
  if (tooltip.classList.contains('show')) {
    tooltip.style.left = e.clientX + 'px'; tooltip.style.top = e.clientY + 'px';
  }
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
  const els = $$('.reveal-hero');
  if (!gsap || reduced) return;
  gsap.fromTo(els, { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 1, stagger: 0.12, ease: 'power3.out', delay: 0.15 });
}

function runIntro() {
  const titleEl = $('#intro-title');
  'LIMINAL MULTIVERSE'.split('').forEach((ch) => {
    const s = document.createElement('span');
    s.textContent = ch === ' ' ? '\u00A0' : ch;
    titleEl.appendChild(s);
  });
  let visited = false;
  try { visited = sessionStorage.getItem('liminal-visited') === '1'; } catch {}
  if (visited || reduced) { finishIntro(); return; }
  if (!gsap) { finishIntro(); return; }
  const tl = gsap.timeline();
  tl.to('#intro-title span', { opacity: 1, y: 0, duration: 0.7, stagger: 0.045, ease: 'power3.out' })
    .to('#intro-fill', { width: '100%', duration: 1.5, ease: 'power2.inOut' }, '-=0.5')
    .add(finishIntro, '+=0.15');
}
$('#intro-skip').addEventListener('click', finishIntro);

// Deep-link: #world/<id>
function checkHashWorld() {
  const match = location.hash.match(/^#world\/(.+)$/);
  if (match && memberById(match[1])) enterWorld(match[1]);
}

// ---------- Navigation / scroll ----------
function initNav() {
  const nav = $('#nav');
  addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', scrollY > 40);
    if (engine?.available && !document.body.classList.contains('in-world')) {
      engine.scrollDrift = Math.min(1, scrollY / (innerHeight * 1.1));
    }
  }, { passive: true });

  $('#burger').addEventListener('click', () => {
    document.body.classList.toggle('menu-open');
    audio.blip();
  });

  // Smooth anchor + đóng menu mobile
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
      } else {
        target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      }
      history.replaceState(null, '', id);
    });
  });

  // Active section
  const links = $$('.nav-links a[data-nav]');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        links.forEach((l) => l.classList.toggle('active', l.dataset.nav === en.target.id));
      }
    });
  }, { rootMargin: '-38% 0px -52% 0px' });
  ['home', 'multiverse', 'members', 'projects', 'about', 'contact'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  });
}

// ---------- Reveal on scroll ----------
function initReveal() {
  const targets = $$('.reveal');
  if (!gsap || reduced) { targets.forEach((el) => { el.style.opacity = 1; el.style.transform = 'none'; }); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      gsap.to(en.target, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out' });
      io.unobserve(en.target);
    });
  }, { threshold: 0.12 });
  targets.forEach((el) => io.observe(el));
}

// ---------- Magnetic buttons (desktop) ----------
function initMagnetic() {
  if (!gsap || reduced || isMobile()) return;
  $$('.magnetic').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.18, y: (e.clientY - r.top - r.height / 2) * 0.28, duration: 0.4, ease: 'power3.out' });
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
    if (enter) { audio.blip(); enterWorld(enter.dataset.enter); }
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
renderPortalCards();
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
