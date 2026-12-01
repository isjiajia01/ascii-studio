/**
 * Development-only motion tuning panel. `import.meta.env.DEV` is false in `vite build`,
 * so this branch and the panel module are dropped from the production bundle.
 */
if (import.meta.env.DEV) {
  void Promise.all([import('./motion-panel'), import('../entrance')]).then(([P, E]) => {
    const { mountMotionPanel, cubicBezier, spring } = P;
    const ease = cubicBezier(0.22, 1, 0.36, 1);
    const ms = (v: number, speed: number) => Math.round(v / speed) + 'ms';
    const px = (v: number) => v + 'px';
    const $ = <T extends Element>(q: string) => document.querySelector<T>(q);

    /** Close a <details> at once, then click its summary so the entrance plays again. */
    const reopen = (d: HTMLDetailsElement | null) => {
      if (!d) return;
      if (d.open) { d.getAnimations({ subtree: true }).forEach(a => a.cancel()); d.open = false; }
      requestAnimationFrame(() => d.querySelector<HTMLElement>(':scope > summary')?.click());
    };

    mountMotionPanel({
      site: 'ascii.isjia.page',
      tabs: [
        {
          id: 'menu', label: 'Menu',
          rows: [
            { key: 'squash', label: 'Squash', min: 0.5, max: 1, step: 0.01, def: 0.86, unit: '', hint: 'Height it starts at' },
            { key: 'offset', label: 'Offset', min: 0, max: 24, step: 1, def: 6, unit: 'px' },
            { key: 'y1', label: 'Bounce', min: 1, max: 2.2, step: 0.01, def: 1.45, unit: '',
              show: y1 => '+' + ((P.overshoot(cubicBezier(0.2, y1, 0.35, 1)).value - 1) * 100).toFixed(1) + '%' },
          ],
          tokens: (v, s) => ({
            '--m-menu-squash': String(v.squash), '--m-menu-offset': px(v.offset),
            '--m-menu-ease': `cubic-bezier(0.2, ${v.y1}, 0.35, 1)`, '--m-menu-dur': ms(360, s), '--m-menu-fade': ms(170, s), '--m-leave': ms(150, s),
          }),
          curve: v => ({ ease: cubicBezier(0.2, v.y1, 0.35, 1), durMs: 360 }),
          replay: () => reopen($<HTMLDetailsElement>('#menu')),
        },
        {
          id: 'acc', label: 'Fold',
          rows: [
            { key: 'dur', label: 'Duration', min: 100, max: 800, step: 10, def: 280, unit: 'ms' },
            { key: 'offset', label: 'Offset', min: 0, max: 24, step: 1, def: 6, unit: 'px' },
            { key: 'delay', label: 'Stagger', min: 0, max: 120, step: 5, def: 40, unit: 'ms', hint: 'Content starts this long after the height' },
          ],
          tokens: (v, s) => ({
            '--m-acc-dur': ms(v.dur, s), '--m-acc-close': ms(v.dur * 200 / 280, s), '--m-acc-offset': px(v.offset), '--m-acc-delay': ms(v.delay, s),
          }),
          curve: v => ({ ease, durMs: v.dur }),
          replay: () => reopen($<HTMLDetailsElement>('details.grp, .faq details')),
        },
        {
          id: 'pre', label: 'Preview',
          rows: [
            { key: 'scale', label: 'Start scale', min: 0.5, max: 1, step: 0.01, def: 0.78, unit: '' },
            { key: 'damping', label: 'Damping', min: 16, max: 50, step: 1, def: 26, unit: '', hint: 'At stiffness 600, mass 1' },
          ],
          tokens: (v, s) => {
            const sp = spring(600, v.damping);
            return {
              '--m-pre-scale': String(v.scale), '--m-pre-ease': sp.linear, '--m-pre-dur': ms(sp.durMs, s), '--m-pre-fade': ms(110, s),
              '--m-recede-dur': ms(360, s), '--m-pre-btn-delay': ms(60, s), '--m-pre-btn-dur': ms(spring(640, 38).durMs, s),
            };
          },
          curve: v => { const sp = spring(600, v.damping); return { ease: sp.ease, durMs: sp.durMs }; },
          replay: () => {
            const dlg = $<HTMLDialogElement>('#viewer');
            if (dlg?.open) { $<HTMLButtonElement>('#vClose')?.click(); setTimeout(() => $<HTMLElement>('a.w-link')?.click(), 400); }
            else $<HTMLElement>('a.w-link')?.click();
          },
        },
        {
          id: 'page', label: 'Swap',
          rows: [
            { key: 'dur', label: 'Duration', min: 100, max: 800, step: 10, def: 240, unit: 'ms' },
            { key: 'offset', label: 'Offset', min: 0, max: 40, step: 1, def: 8, unit: 'px' },
          ],
          tokens: (v, s) => ({ '--m-page-dur': ms(v.dur, s), '--m-page-fade': ms(v.dur * 160 / 240, s), '--m-page-leave': ms(120, s), '--m-page-offset': px(v.offset) }),
          curve: v => ({ ease, durMs: v.dur }),
          replay: () => $<HTMLButtonElement>('#vNext')?.click(),
        },
        {
          id: 'list', label: 'List',
          rows: [
            { key: 'dur', label: 'Duration', min: 100, max: 800, step: 10, def: 360, unit: 'ms' },
            { key: 'offset', label: 'Offset', min: 0, max: 40, step: 1, def: 8, unit: 'px' },
            { key: 'stagger', label: 'Stagger', min: 0, max: 120, step: 5, def: 30, unit: 'ms' },
          ],
          tokens: (v, s) => ({ '--m-list-dur': ms(v.dur, s), '--m-list-fade': ms(v.dur / 2, s), '--m-list-offset': px(v.offset), '--m-list-stagger': ms(v.stagger, s) }),
          curve: v => ({ ease, durMs: v.dur }),
          replay: () => {
            const els = [...document.querySelectorAll<HTMLElement>('.rise.in')].filter(el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
            E.riseIn(els);
          },
        },
      ],
    });
  });
}
