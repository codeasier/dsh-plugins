export const DEPARTURE_CSS = `
[data-maple-departure]{container:maple-stop / inline-size;position:relative;z-index:2;flex:none;width:100%;color:var(--m-ink);padding:clamp(8px,3vh,32px) 0 6px}
[data-maple-departure] .m-route{margin:auto;width:min(510px,calc(100% - 24px));box-sizing:border-box;display:flex;align-items:center;gap:12px;padding:9px 13px 11px;border:var(--m-frame);border-radius:var(--m-radius);corner-shape:var(--m-shape);background:var(--m-inlay),var(--m-facets),var(--m-reflection),var(--m-paper);box-shadow:var(--m-polish),var(--m-sill),var(--m-depth)}
[data-maple-departure] .m-party{display:flex;align-items:end;justify-content:center;min-width:64px;gap:2px;background:radial-gradient(ellipse at 50% 100%,var(--m-plate-soft-2),transparent 70%);border-bottom:2px solid var(--m-edge)}
[data-maple-departure] .m-place{flex:1;min-width:0;display:grid;gap:3px}
[data-maple-departure] .m-place small{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--m-brand);font-weight:600;letter-spacing:.06em;font-variant-numeric:tabular-nums}
[data-maple-departure] .m-place strong{font:700 17px/1.4 'Songti SC','Noto Serif CJK SC',Georgia,serif;overflow-wrap:anywhere}
[data-maple-departure] .m-place small::before{content:'';width:13px;height:13px;background:currentColor;mask:var(--m-ornament) center/contain no-repeat}
[data-maple-departure] button{color:inherit;background:var(--m-slot);border:var(--m-frame);border-radius:9px;min-width:32px;min-height:32px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:600;padding:4px 9px;box-shadow:var(--m-polish)}
[data-maple-departure] .m-arrows{display:flex;align-items:center;gap:5px}
[data-maple-departure] .m-go{background:var(--m-plate-fill);color:var(--m-plate-ink);font-weight:650}
[data-maple-departure] button:is(:focus-visible,:hover){outline:2px solid var(--m-light);outline-offset:1px}
@container maple-stop (max-width:470px){[data-maple-departure] .m-party{display:none}[data-maple-departure] .m-route{gap:6px}[data-maple-departure] .m-place strong{font-size:14px}}
@container maple-stop (max-width:310px){[data-maple-departure] .m-route{flex-direction:column;text-align:center}[data-maple-departure] .m-place small{justify-content:center}}
@media(max-height:520px){[data-maple-departure]{display:none}}
`
