/**
 * Entrances: how menus, folding groups, the viewer and lists come in and go out.
 * Every number is a motion token on :root (src/style.css, "motion tokens"), so the
 * development tuning panel (src/dev/motion.ts) can change them live.
 * Rules: transform + opacity (heights only where the layout must move); a close
 * interrupts an open from where it is; reduced motion only fades.
 */

const root = document.documentElement;
const rm = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => rm.matches;

const cs = () => getComputedStyle(root);
export const tok = (name: string) => cs().getPropertyValue(name).trim();
export const num = (name: string, fallback = 0) => { const v = parseFloat(tok(name)); return Number.isFinite(v) ? v : fallback; };
export const ms = (name: string, fallback = 0) => {
  const v = tok(name); if (!v) return fallback;
  const n = parseFloat(v); return Number.isFinite(n) ? (v.endsWith('ms') ? n : v.endsWith('s') ? n * 1000 : n) : fallback;
};
const EASE_IN = 'cubic-bezier(.4,0,1,1)';

/* ---------- interruption: every element keeps its running animations; a new one starts from where they are ---------- */
const running = new WeakMap<Element, Animation[]>();
function stop(el: Element, props: string[] = ['transform', 'opacity', 'height', 'filter']): Record<string, string> {
  const c = getComputedStyle(el), from: Record<string, string> = {};
  for (const p of props) from[p] = c.getPropertyValue(p);
  running.get(el)?.forEach(a => a.cancel());
  running.delete(el);
  return from;
}
function play(el: HTMLElement, frames: Keyframe[], o: KeyframeAnimationOptions): Animation {
  const a = el.animate(frames, o);
  const list = running.get(el) ?? [];
  list.push(a); running.set(el, list);
  el.style.willChange = 'transform, opacity';
  const holds = o.fill === 'forwards' || o.fill === 'both';
  a.finished.then(() => {
    if (holds) { el.style.willChange = ''; return; } // stays tracked so the next motion can cancel it
    const l = running.get(el)?.filter(x => x !== a) ?? [];
    if (l.length) running.set(el, l); else { running.delete(el); el.style.willChange = ''; }
  }, () => {});
  return a;
}
const busy = (el: Element) => !!running.get(el)?.some(a => a.playState === 'running');
let backdrop: Animation | null = null;
function animBackdrop(dlg: HTMLDialogElement, from: number, to: number, o: KeyframeAnimationOptions) {
  backdrop?.cancel();
  try { backdrop = dlg.animate([{ opacity: from }, { opacity: to }], { ...o, pseudoElement: '::backdrop' }); } catch { backdrop = null; }
}

/* ---------- 2a · menu below its trigger: squash from the corner by the button, a small bounce ---------- */
export function menuMotion(menu: HTMLDetailsElement) {
  const pop = menu.querySelector<HTMLElement>('.menu-pop'); const sum = menu.querySelector('summary');
  if (!pop || !sum) return { close: (_focus = false) => { menu.open = false; } };
  let want = menu.open;
  const open = () => {
    want = true;
    const from = busy(pop) ? stop(pop) : null;
    menu.open = true;
    if (reduced()) { play(pop, [{ opacity: from?.opacity ?? 0 }, { opacity: 1 }], { duration: ms('--m-menu-fade', 170), easing: 'ease' }); return; }
    const sq = num('--m-menu-squash', 0.86), off = tok('--m-menu-offset') || '6px';
    pop.style.transformOrigin = 'top right';
    play(pop, [{ transform: from?.transform && from.transform !== 'none' ? from.transform : `translateY(-${off}) scale(0.96, ${sq})` }, { transform: 'none' }],
      { duration: ms('--m-menu-dur', 360), easing: tok('--m-menu-ease') || 'cubic-bezier(.2,1.45,.35,1)' });
    play(pop, [{ opacity: from?.opacity ?? 0 }, { opacity: 1 }], { duration: ms('--m-menu-fade', 170), easing: 'ease' });
  };
  const close = (focus = false) => {
    if (!menu.open || !want) return;
    want = false;
    const from = stop(pop);
    const d = ms('--m-leave', 150);
    const frames: Keyframe[] = reduced()
      ? [{ opacity: from.opacity }, { opacity: 0 }]
      : [{ opacity: from.opacity, transform: from.transform }, { opacity: 0, transform: `translateY(-${tok('--m-menu-offset') || '6px'}) scale(0.98, 0.94)` }];
    play(pop, frames, { duration: d, easing: EASE_IN, fill: 'forwards' }).finished.then(a => { if (!want) { menu.open = false; } a.cancel(); }, () => {});
    if (focus) sum.focus();
  };
  sum.addEventListener('click', e => { e.preventDefault(); if (menu.open && want) close(); else open(); });
  menu.addEventListener('click', e => { if ((e.target as HTMLElement).closest('a')) close(); });
  document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target as Node)) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open && want) close(true); });
  return { close };
}

/* ---------- 2g · folding section: the height grows, what is below moves with it, the content follows ---------- */
export function accordion(d: HTMLDetailsElement) {
  const sum = d.querySelector(':scope > summary') as HTMLElement | null;
  if (!sum || d.dataset.acc) return;
  d.dataset.acc = '1';
  let want = d.open;
  const content = () => [...d.children].filter((c): c is HTMLElement => c !== sum && c instanceof HTMLElement);
  sum.addEventListener('click', e => {
    e.preventDefault();
    const startH = d.getBoundingClientRect().height;
    stop(d, ['height']);
    want = !(d.open && want);
    if (want) {
      d.open = true;
      const endH = d.getBoundingClientRect().height;
      const kids = content();
      if (reduced()) {
        kids.forEach(k => { const f = stop(k); play(k, [{ opacity: f.opacity === '1' ? 0 : f.opacity }, { opacity: 1 }], { duration: ms('--m-acc-dur', 280) / 2, easing: 'ease' }); });
        return;
      }
      d.style.overflow = 'clip';
      play(d, [{ height: startH + 'px' }, { height: endH + 'px' }], { duration: ms('--m-acc-dur', 280), easing: tok('--m-ease') })
        .finished.then(() => { if (!busy(d)) d.style.overflow = ''; }, () => {});
      const off = tok('--m-acc-offset') || '6px';
      kids.forEach(k => {
        const f = stop(k);
        play(k, [{ opacity: f.opacity === '1' ? 0 : f.opacity, transform: `translateY(-${off})` }, { opacity: 1, transform: 'none' }],
          { duration: ms('--m-acc-dur', 280), delay: ms('--m-acc-delay', 40), easing: tok('--m-ease'), fill: 'backwards' });
      });
    } else {
      const endH = sum.getBoundingClientRect().height;
      const kids = content();
      const dur = ms('--m-acc-close', 200);
      kids.forEach(k => { const f = stop(k); play(k, [{ opacity: f.opacity }, { opacity: 0 }], { duration: dur * 0.5, easing: EASE_IN, fill: 'forwards' }); });
      const done = () => { if (!want) { d.open = false; kids.forEach(k => stop(k)); } d.style.overflow = ''; };
      if (reduced()) { setTimeout(done, dur * 0.5); return; }
      d.style.overflow = 'clip';
      play(d, [{ height: startH + 'px' }, { height: endH + 'px' }], { duration: dur, easing: tok('--m-ease'), fill: 'forwards' })
        .finished.then(a => { done(); if (!want) a.cancel(); }, () => {});
    }
  });
}

/* ---------- 2h · list items: rise and fade in, staggered, at most eight then the rest together ---------- */
export function riseIn(els: HTMLElement[]) {
  const step = ms('--m-list-stagger', 30), max = 8;
  els.forEach((el, i) => {
    const f = stop(el);
    const delay = Math.min(i, max) * step;
    if (reduced()) { play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: ms('--m-list-fade', 180), delay, easing: 'ease', fill: 'backwards' }); return; }
    play(el, [{ transform: `translateY(${tok('--m-list-offset') || '8px'})` }, { transform: 'none' }], { duration: ms('--m-list-dur', 360), delay, easing: tok('--m-ease'), fill: 'backwards' });
    play(el, [{ opacity: f.opacity === '1' ? 0 : f.opacity }, { opacity: 1 }], { duration: ms('--m-list-fade', 180), delay, easing: 'ease', fill: 'backwards' });
  });
}
export function fadeOut(els: HTMLElement[]): Promise<void> {
  if (!els.length) return Promise.resolve();
  return Promise.all(els.map(el => { const f = stop(el); return play(el, [{ opacity: f.opacity }, { opacity: 0 }], { duration: ms('--m-page-leave', 120), easing: EASE_IN, fill: 'forwards' }).finished.catch(() => {}); }))
    .then(() => els.forEach(el => stop(el)));
}

/* ---------- 2j · a view replaced in place: out 120ms away from the direction, in 240ms from it ---------- */
export async function swap(els: HTMLElement[], dir: number, change: () => void) {
  const off = parseFloat(tok('--m-page-offset')) || 8;
  const r = reduced();
  await Promise.all(els.map(el => {
    const f = stop(el);
    return play(el, r ? [{ opacity: f.opacity }, { opacity: 0 }] : [{ opacity: f.opacity, transform: f.transform }, { opacity: 0, transform: `translateX(${-dir * off}px)` }],
      { duration: ms('--m-page-leave', 120), easing: EASE_IN, fill: 'forwards' }).finished.catch(() => {});
  }));
  change();
  els.forEach(el => {
    stop(el);
    if (!r) play(el, [{ transform: `translateX(${dir * off}px)` }, { transform: 'none' }], { duration: ms('--m-page-dur', 240), easing: tok('--m-ease') });
    play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: ms('--m-page-fade', 160), easing: 'ease' });
  });
}

/* ---------- 2d · window opened by a click on content: grows from the point clicked; the page recedes ---------- */
export function previewIn(dlg: HTMLDialogElement, at: { x: number; y: number } | null, behind: HTMLElement[], follow: HTMLElement[]) {
  const x = at ? Math.max(0, Math.min(innerWidth, at.x)) : innerWidth / 2, y = at ? Math.max(0, Math.min(innerHeight, at.y)) : innerHeight / 2;
  const live = busy(dlg), f = stop(dlg);
  if (!live) { f.transform = 'none'; f.opacity = '1'; }
  if (reduced()) { play(dlg, [{ opacity: 0 }, { opacity: 1 }], { duration: ms('--m-pre-fade', 110), easing: 'ease-out' }); return; }
  dlg.style.transformOrigin = `${x}px ${y}px`;
  const s = num('--m-pre-scale', 0.78);
  play(dlg, [{ transform: f.transform !== 'none' ? f.transform : `scale(${s})` }, { transform: 'none' }], { duration: ms('--m-pre-dur', 540), easing: tok('--m-pre-ease') || tok('--m-ease') });
  play(dlg, [{ opacity: f.opacity === '1' ? 0 : f.opacity }, { opacity: 1 }], { duration: ms('--m-pre-fade', 110), easing: 'ease-out' });
  animBackdrop(dlg, 0, 1, { duration: ms('--m-recede-dur', 360), easing: tok('--m-recede-ease') });
  behind.forEach(el => {
    const g = stop(el), r = el.getBoundingClientRect();
    el.style.transformOrigin = `${x - r.left}px ${y - r.top}px`;
    play(el, [{ transform: g.transform, filter: g.filter }, { transform: 'scale(0.95)', filter: 'blur(4px)' }], { duration: ms('--m-recede-dur', 360), easing: tok('--m-recede-ease'), fill: 'forwards' });
  });
  follow.forEach(el => { const g = stop(el); play(el, [{ transform: g.transform !== 'none' ? g.transform : 'scale(0.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: ms('--m-pre-btn-dur', 420), delay: ms('--m-pre-btn-delay', 60), easing: tok('--m-pre-btn-ease') || tok('--m-ease'), fill: 'backwards' }); });
}
export function previewOut(dlg: HTMLDialogElement, to: { x: number; y: number } | null, behind: HTMLElement[]): Promise<void> {
  const f = stop(dlg);
  const d = ms('--m-leave', 150);
  behind.forEach(el => { const g = stop(el); if (!reduced()) play(el, [{ transform: g.transform, filter: g.filter }, { transform: 'none', filter: 'blur(0)' }], { duration: ms('--m-recede-dur', 360) * 0.6, easing: tok('--m-ease') }); });
  if (to && !reduced()) dlg.style.transformOrigin = `${to.x}px ${to.y}px`;
  const frames: Keyframe[] = reduced() ? [{ opacity: f.opacity }, { opacity: 0 }] : [{ opacity: f.opacity, transform: f.transform }, { opacity: 0, transform: `scale(${(1 + num('--m-pre-scale', 0.78)) / 2})` }];
  animBackdrop(dlg, 1, 0, { duration: d, easing: EASE_IN, fill: 'forwards' });
  return play(dlg, frames, { duration: d, easing: EASE_IN, fill: 'forwards' }).finished.then(() => {}, () => {});
}
