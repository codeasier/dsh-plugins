export const HUD_CSS = `
/* Keep the host counters available when the HUD is unmounted. The client
   mounts each dock entry in a [data-slot-item] anchor, so match descendants
   instead of direct children to cover both the old and the wrapped outlet. */
[data-slot="conversation.composer.dock"]:has([data-maple-hud]) [data-composer-stat],
[data-composer-dock]:has([data-maple-hud]) > span:has(> button[aria-haspopup="dialog"]),
[data-composer-dock]:has([data-maple-hud]) > .JObwrW_root { display: none; }
[data-maple-hud], [data-maple-tip] {
  --gauge-ink: var(--dsw-alias-label-primary);
  --gauge-paper: var(--dsw-alias-bg-layer-1);
  --gauge-edge: color-mix(in srgb, var(--gauge-ink) 20%, transparent);
  --gauge-tint: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--gauge-paper));
  color: var(--gauge-ink); font-variant-numeric: tabular-nums;
}
[data-maple-hud] {
  display: flex; align-items: center; gap: 3px; min-width: 0; max-width: 100%;
  font-size: 11px; line-height: 1; white-space: nowrap;
}
[data-maple-hud] button.m-bar {
  display: inline-flex; align-items: center; gap: 5px; min-width: 0; min-height: 23px;
  margin: 0; padding: 2px 4px; border: 0; border-radius: 7px; background: transparent;
  font: inherit; font-variant-numeric: tabular-nums; color: inherit; cursor: pointer;
}
[data-maple-hud] .m-bar:disabled { cursor: default; opacity: .65; }
[data-maple-hud] .m-bar:is([aria-expanded=true],:focus-visible) { background: var(--gauge-tint); }
[data-maple-hud] .m-bar:focus-visible { outline: 2px solid var(--dsw-focus-ring-color); outline-offset: -1px; }
@media (hover:hover) { [data-maple-hud] .m-bar:enabled:hover { background: var(--gauge-tint); } }
[data-maple-hud] .m-bar-tag { font-size: 10px; font-weight: 750; letter-spacing: .04em; }
[data-maple-hud] .m-bar-num { font-weight: 600; }
[data-maple-hud] .m-level {
  order: -1; padding: 3px 6px; margin-right: 2px; border: 1px solid var(--gauge-edge);
  border-radius: 6px; corner-shape: bevel; font-weight: 750; letter-spacing: .01em;
  background: linear-gradient(115deg, transparent 18%, #ffffff40 21%, transparent 45%),
    linear-gradient(var(--gauge-paper), var(--gauge-tint) 55%, color-mix(in srgb, var(--gauge-ink) 13%, var(--gauge-paper)));
  box-shadow: inset 0 1px #ffffff52, 0 1px var(--gauge-edge);
}
[data-maple-hud] .m-bar-track {
  box-sizing: border-box; position: relative; width: clamp(40px, 4vw, 58px); min-width: 16px;
  height: 10px; border-radius: 4px; overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--gauge-ink) 44%, #32455a);
  background: linear-gradient(#263544, #44556b); box-shadow: inset 0 2px 2px #06132c55, 0 1px #ffffff55;
}
[data-maple-hud] .m-bar-track::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(#ffffff6b, #ffffff1f 42%, transparent 45%),
    linear-gradient(90deg, transparent calc(100% - 1px), #13203450 0) 0 0 / 20% 100%;
}
[data-maple-hud] .m-bar-fill { display: block; height: 100%; box-shadow: inset -1px 0 #ffffff88; }
[data-maple-hud] [data-bar=hp] .m-bar-fill { background: linear-gradient(#ff938b, #eb384c 54%, #bf1f45 85%, #f85563); }
[data-maple-hud] [data-bar=exp] .m-bar-fill { background: linear-gradient(#ffe986, #ffbd2d 54%, #dd8617 85%, #ffcf4f); }
[data-maple-hud] [data-low] .m-bar-track { border-color: #ed4855; box-shadow: 0 0 0 2px #ed48552e; }
@media (max-width: 959px) {
  [data-maple-hud] button.m-bar { gap: 3px; padding-inline: 2px; }
  [data-maple-hud] .m-level { padding-inline: 4px; }
}
@media (max-width: 819px) {
  [data-maple-hud] .m-bar-tag { display: none; }
  [data-maple-hud] .m-bar-track { width: 32px; }
}
[data-maple-tip-holder] { position: fixed; z-index: 1200; }
[data-maple-tip] {
  box-sizing: border-box; width: min(292px, 100vw - 24px); max-height: 75dvh; overflow: auto;
  padding: 12px 14px; border: 1px solid var(--gauge-edge); border-radius: 14px;
  background: radial-gradient(ellipse at 95% 0, var(--gauge-tint), transparent 65%), var(--gauge-paper);
  box-shadow: inset 0 1px #ffffff38, 0 2px 3px #10213912, 0 12px 30px #10213926;
  font-size: 12px; line-height: 1.5;
}
[data-maple-tip] .m-tip-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
[data-maple-tip] .m-tip-title { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 700; }
[data-maple-tip] .m-tip-title::before {
  content: ''; width: 14px; height: 14px; background: var(--dsw-alias-brand-primary);
  mask: var(--m-ornament, radial-gradient(circle, black 40%, transparent 44%)) center / contain no-repeat;
}
[data-maple-tip] .m-tip-percent { color: var(--dsw-alias-brand-text); font-weight: 700; }
[data-maple-tip] .m-tip-figures { margin-left: auto; white-space: nowrap; font-weight: 650; }
[data-maple-tip] .m-tip-bar { display: flex; gap: 1px; height: 8px; margin: 10px 0 7px; border-radius: 4px; background: var(--gauge-edge); overflow: hidden; }
[data-maple-tip] .m-tip-seg { height: 100%; min-width: 2px; box-shadow: inset 0 1px #ffffff47; }
[data-maple-tip] .m-tip-seg[data-seg=total] { background: var(--dsw-alias-label-tertiary); }
[data-maple-tip] [data-seg=system] { background: var(--dsw-alias-chart-system); }
[data-maple-tip] [data-seg=tools] { background: var(--dsw-alias-chart-tools); }
[data-maple-tip] [data-seg=messages] { background: var(--dsw-alias-chart-messages); }
[data-maple-tip] .m-tip-rows { margin: 0; }
[data-maple-tip] .m-tip-head + .m-tip-rows { margin-top: 8px; padding-top: 5px; border-top: 1px solid var(--gauge-edge); }
[data-maple-tip] .m-tip-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 3px 0; }
[data-maple-tip] .m-tip-row dt { display: inline-flex; align-items: center; gap: 7px; color: var(--dsw-alias-label-secondary); }
[data-maple-tip] .m-tip-row dd { margin: 0; font-weight: 600; text-align: end; }
[data-maple-tip] .m-tip-swatch { flex: none; width: 8px; height: 8px; border-radius: 3px; }
[data-maple-tip] .m-tip-empty { margin: 0; color: var(--dsw-alias-label-secondary); }
@media (prefers-reduced-motion: no-preference) {
  [data-maple-hud] .m-bar-fill { transition: width 250ms ease-out; }
  [data-maple-hud] .m-bar:enabled:active { transform: translateY(1px); }
  [data-maple-tip] { animation: maple-tip-in 130ms ease-out; }
}
@keyframes maple-tip-in { from { opacity: 0; transform: translateY(4px); } }
`
