import { ms } from './entrance';

/** Staggered entrance (2h): blocks rise 8px and fade in as they scroll into view, 30ms apart, at most eight
 *  steps, then the rest together. Under reduced motion they only fade (see .rise in style.css).
 *  Classes are added by script, so nothing is hidden without it. */
requestAnimationFrame(() => {
  const els = [...document.querySelectorAll<HTMLElement>(
    'main > section > *, main > section > .wrap > *, .lib-wall li, footer .wrap > *')]
    .filter(el => !el.closest('[hidden]') && getComputedStyle(el).position !== 'sticky');
  els.forEach(el => el.classList.add('rise'));
  const io = new IntersectionObserver(es => {
    const step = ms('--m-list-stagger', 30);
    let n = 0;
    for (const e of es) {
      if (!e.isIntersecting) continue;
      (e.target as HTMLElement).style.setProperty('--d', Math.min(n++, 8) * step + 'ms');
      e.target.classList.add('in'); io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  els.forEach(el => io.observe(el));
});
