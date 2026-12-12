// First observations establish a baseline, including after a session switch.
export function feedbackStep(previous, sessionId, turns, hp) {
  const last = previous?.sessionId === sessionId ? previous : null
  const level = turns !== null && last?.turns != null && turns === last.turns + 1
  // Do not retrigger if the estimate flickers around 20%.
  const low = hp !== null && hp <= 20 && last?.armed === true
  const armed = hp === null ? false : hp > 25 || (hp > 20 && (last?.armed ?? true))
  return { sessionId, turns, armed, event: low ? 'low' : level ? 'level' : null }
}

export const FEEDBACK_CSS = `
[data-maple-hud] { position:relative }
[data-maple-hud] .m-flash { position:absolute; bottom:calc(100% + 6px); left:50%; translate:-50% 0; pointer-events:none; white-space:nowrap; z-index:4; border-radius:8px; padding:5px 10px; font:700 12px/1.25 ui-rounded,sans-serif; letter-spacing:.04em; color:#503006; background:linear-gradient(#fffadc,#ffd573); border:1px solid #bd8631; box-shadow:inset 0 1px white,0 3px 9px #5537172b }
[data-maple-hud] .m-flash[data-event=low] {background:#fff0e8;color:#922c30;border-color:#ed9f92;letter-spacing:0}
[data-maple-hud] [data-low] .m-bar-num {color:var(--dsw-alias-state-error-primary);font-weight:700}
@media (prefers-reduced-motion:no-preference) {
  [data-maple-hud] .m-flash[data-event=level] {animation:maple-rise 1.65s ease-out both}
  @keyframes maple-rise {0%{opacity:0;transform:translateY(6px) scale(.9)}18%{opacity:1;transform:translateY(-2px) scale(1.04)}35%,78%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-5px)}}
}`

export const LOOT_CSS = `@media (prefers-reduced-motion:no-preference) {
  [data-presented-file] > button[title] + span {transition:filter .72s ease-out,transform .45s ease-out}
  @starting-style { [data-presented-file] > button[title] + span {filter:drop-shadow(0 0 6px var(--m-loot,var(--m-gold)));transform:translateY(-3px) scale(1.12)} }
}`
