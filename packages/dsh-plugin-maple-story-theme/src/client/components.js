import { MARKDOWN_RULES } from './markdown.js'
import { QUESTION_RULES } from './questions.js'
import { bubbleRules } from './rings.js'

const silhouette = 'border-radius:var(--m-radius); corner-shape:var(--m-shape);'
const panel = `${silhouette} border:var(--m-frame); background:var(--m-paper); box-shadow:var(--m-polish), var(--m-depth);`
const selected =
  'background:linear-gradient(103deg, var(--m-plate-soft-2), var(--m-plate-soft));border-color:transparent;border-radius:10px;box-shadow:inset 2px 0 var(--m-brand), var(--m-glow-shadow);'
const etched = 'background:var(--m-facets),var(--m-reflection),var(--m-paper);'
const fileSlots = Object.entries({
  '397EDA': ['doc', 'docx'],
  '18875E': ['xls', 'xlsx', 'csv'],
  D6762D: ['ppt', 'pptx'],
  D54448: ['pdf'],
  C18A20: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'],
  996738: ['zip', 'gz', 'tar'],
  '8566BF': ['js', 'ts', 'py', 'md', 'json', 'tsx', 'html', 'css'],
}).map(([color, extensions]) => [
  extensions.map((ext) => `[data-presented-file]:has(> button[title$=".${ext}" i])`).join(', '),
  `--m-loot:#${color};`,
])

/** Mask shorthand that paints an ornament silhouette in any color. */
const ORNAMENT_MASK =
  'mask: var(--m-ornament) center / contain no-repeat; -webkit-mask: var(--m-ornament) center / contain no-repeat;'

/**
 * The skin sheet: `[selector, declarations]`, in cascade order. A
 * selector may list alternatives; each is resolved on its own. `@hover `
 * moves a rule into the hover media query.
 */
const SKIN_RULES = [
  /* Sidebar column and chrome */
  ['[data-slot="sidebar"] {layout.sidebarCol}', 'border-right: 1px solid var(--m-edge);'],
  [
    '[data-slot="sidebar.session.action"] {sidebar.newSession}',
    'background: var(--m-plate-fill);' +
      'border: var(--m-frame);' +
      'color: var(--m-plate-ink);' +
      'box-shadow: var(--m-bevel), var(--m-lip-shadow);' +
      'font-weight: 700;' +
      'text-shadow: 0 1px 0 rgba(0, 0, 0, 0.3);',
  ],
  [
    '@hover [data-slot="sidebar.session.action"] {sidebar.newSession}:hover',
    'filter: brightness(1.08) saturate(1.04);',
  ],
  [
    '[data-slot="sidebar.session.action"] {sidebar.newSession}:active',
    'transform:translateY(1px);box-shadow:var(--m-polish);',
  ],
  ['button:has(> {sidebar.panelGlyph})', 'border-radius: var(--dsw-radius-md);'],
  [
    `${tripleAttributes('[data-slot="sidebar.brand.mark"]')} img, ${tripleAttributes('[data-slot="sidebar.brand.mark"]')} svg`,
    'display: block; transform: translateY(1px);',
  ],
  [
    '{sidebar.panelGlyph}',
    'width: 26px; height: 26px; border-radius: 8px;' +
      'background: transparent;' +
      'box-shadow: none;' +
      'color: var(--m-ink-soft);',
  ],
  ['@hover button:has(> {sidebar.panelGlyph}):hover', 'background: var(--m-plate-soft);'],
  [
    '@hover button:has(> {sidebar.panelGlyph}):hover {sidebar.panelGlyph}',
    'background: var(--m-plate-soft-2); color: var(--m-brand);',
  ],
  ['{sidebar.settingsArea}', 'border-top: 1px solid var(--m-ink-3); padding-top: 4px;'],

  /* Sidebar session list — the orca project sidebar */
  [
    '{orca.root} {orca.title}',
    'display: inline-flex; align-items: center; gap: 6px; color: var(--m-ink-soft);',
  ],
  [
    '{orca.root} {orca.title}::before',
    `content: ""; width: 11px; height: 11px; background: var(--m-brand); ${ORNAMENT_MASK}`,
  ],
  [
    '{orca.root} {orca.project-switcher}',
    'border:var(--m-frame);border-radius:12px;background:var(--m-paper);box-shadow:var(--m-polish);',
  ],
  ['@hover {orca.root} {orca.project-switcher}:hover', 'border-color:var(--m-light);'],
  [
    '{orca.root} {orca.switcher-tabs}',
    'padding:3px;border:0;border-radius:11px;background:color-mix(in srgb,var(--m-slot) 72%,transparent);box-shadow:none;',
  ],
  ['{orca.root} {orca.switcher-tab}', 'border-radius:8px;color:var(--m-ink-soft);font-weight:500;'],
  [
    '{orca.root} {orca.switcher-tab}.is-active',
    'background:var(--m-surf);color:var(--m-brand);font-weight:650;box-shadow:0 1px 3px var(--m-ink-3);',
  ],
  ['{orca.root} {orca.session}', 'margin-bottom: 3px; border: 1px solid transparent;'],
  [
    '@hover {orca.root} {orca.session}:hover',
    'background: var(--m-plate-soft); border-color: var(--m-ink-3);',
  ],
  ['{orca.root} {orca.session}.is-current', selected],
  [
    '{orca.root} {orca.session}.is-current {orca.session-title}::before, {rows.sessionRow}{rows.selected} {rows.title}::before',
    `content:'';display:inline-block;vertical-align:-1px;width:13px;height:13px;margin-right:5px;background:var(--m-brand);${ORNAMENT_MASK}`,
  ],
  ['{orca.root} {orca.session}.is-current {orca.session-title}', 'font-weight: 700;'],
  [
    '{orca.root} {orca.status-dot}',
    'width: 8px; height: 8px; margin: 2px; border-radius: 2px; opacity: 0.85; box-shadow: 0 0 0 1px var(--m-ink-3);',
  ],
  ['{orca.root} {orca.session-time}', 'color: var(--m-ink-soft);'],
  ['{orca.root} {orca.worktree}', 'border:0;'],
  ['{orca.root} {orca.session-actions}', 'background:transparent;border:0;box-shadow:none;'],
  // Hide actions only on hover-capable devices and never while keyboard focus or a menu is active.
  [
    '@hover {orca.root} {orca.session}:not(:hover):not(:focus-within):not(:has([aria-expanded="true"])) {orca.session-actions}',
    'opacity:0;pointer-events:none;',
  ],
  [
    '{orca.root} {orca.session}:focus-within {orca.session-actions}, @hover {orca.root} {orca.session}:hover {orca.session-actions}',
    'opacity:1;pointer-events:auto;background:var(--m-plate-soft);border-radius:8px;',
  ],
  [
    '{orca.root} {orca.session-actions} button:focus-visible',
    'outline:2px solid var(--m-brand);outline-offset:-2px;',
  ],
  [
    '{orca.root} {orca.group-head}, {orca.root} {orca.project}, {orca.root} {orca.pinned-group}',
    'border:0; box-shadow:none;',
  ],

  /* Sidebar session list — the client's own workspace browser */
  ['{rows.sessionRow}', 'border-radius: var(--dsw-radius-md);'],
  ['@hover {rows.sessionRow}:hover', 'background: var(--m-plate-soft);'],
  ['{rows.sessionRow}{rows.selected}', selected],
  ['{rows.sessionRow}{rows.selected} {rows.title}', 'font-weight: 700;'],
  ['{rows.projectRow} {rows.title}', 'font-weight: 700;'],

  /* Conversation column */
  [
    '{conversation.header}',
    'border-bottom: 1px solid var(--m-ink-3);' +
      'background: color-mix(in srgb, var(--dsw-alias-bg-base) 80%, transparent);',
  ],
  [
    '[data-conversation-tabs] button[role="tab"][aria-selected="true"]',
    'color: color-mix(in srgb, var(--m-brand) 78%, var(--m-ink)); font-weight: 700;',
  ],
  [
    '[data-conversation-tabs] button[role="tab"][aria-selected="true"]::after',
    'background: var(--m-brand); height: 3px;',
  ],
  [
    '{user.userRow}:has([data-maple-avatar])',
    'display: grid; grid-template-columns: minmax(0, 1fr) auto auto; justify-items: end;' +
      'align-items: end; column-gap: 8px; row-gap: 6px;',
  ],
  ['{user.userRow}:has([data-maple-avatar]) > *', 'grid-column: 2;'],
  // The client wraps UserContent in a factory outlet anchor (display:contents)
  // in newer releases, so place the stack explicitly rather than only through
  // direct children. Actions stay in the second row, below the bubble.
  [
    '{user.userRow}:has([data-maple-avatar]) {user.userStack}',
    'grid-column: 2; grid-row: 1; max-width: calc(var(--dsh-chat-content-width, 748px) * 0.702);',
  ],
  // The portrait stands on the second row, below and to the right of the
  // bubble, so the message sits at its upper-left like a player's speech bubble.
  ['{user.userRow} [data-maple-avatar]', 'grid-column: 3; grid-row: 2; align-self: end;'],
  // The bubble surface and its ring studs come from the ring layer; the plain
  // bubble uses the scene frame with a tidy speech corner (no loose tail).
  ...bubbleRules(tripleAttributes('[data-message-bubble]')),
  // The assistant's question and the user's answer use the same ring and a
  // quest-paper question/answer treatment.
  ...QUESTION_RULES,
  [
    '[data-step-process] button[data-process-activity]',
    'display: inline-flex; align-items: center; gap: 6px; width: fit-content;' +
      'padding: 1px 4px; border: 0; border-radius: 0; background: none; box-shadow: none;' +
      'color: color-mix(in srgb, var(--m-ink) 78%, transparent);' +
      'font-size: 13px; font-weight: 400; letter-spacing: 0;',
  ],
  [
    `${tripleAttributes('[data-step-process] button[data-process-activity]')} span`,
    'font-size: inherit; font-weight: inherit;',
  ],
  [
    '@hover [data-step-process] button[data-process-activity]:hover',
    'color: var(--m-ink); background: none;',
  ],
  [
    '[data-step-process-icon]',
    'width: 18px; height: 18px; border-radius: 0; background: none; box-shadow: none; color: inherit;',
  ],
  ['button[data-turn-process]', 'width: fit-content; border: 0; background: none;'],
  [
    'button[data-turn-process] {turnprocess.label}, [data-turn-trigger]',
    'width:fit-content;border:0;border-radius:9px;background:transparent;box-shadow:none;color:var(--m-ink-soft);font-size:13px;font-weight:400;padding:3px 6px;',
  ],
  [
    '@hover [data-turn-trigger]:hover, @hover button[data-turn-process]:hover {turnprocess.label}',
    'background: var(--m-plate-soft-2);',
  ],
  [
    '[data-variant="think"][data-expanded]',
    'border-left: 2px solid var(--m-ink-3); padding-left: 10px;',
  ],

  /* Task trail: thin rails, no nested tiles. */
  [
    '[data-step-process] [data-disclosure-row], [data-chat-flow] [data-disclosure-row], [data-slot="tool.call.toolview"] [data-disclosure-row], [data-variant="bash"][data-expandable]',
    'border: 0; border-radius: 0; padding: 1px 4px; min-height: 22px; background: none; box-shadow: none;' +
      'color: color-mix(in srgb, var(--m-ink) 68%, transparent);',
  ],
  [
    `${tripleAttributes('[data-step-process] [data-disclosure-row]')} span, ${tripleAttributes('[data-chat-flow] [data-disclosure-row]')} span, ${tripleAttributes('[data-slot="tool.call.toolview"] [data-disclosure-row]')} span`,
    'color: inherit;',
  ],
  [
    '[data-variant="think"] [data-disclosure-row]',
    'color: color-mix(in srgb, var(--dsw-static-blue-500) 90%, transparent);',
  ],
  [
    '@hover [data-step-process] [data-disclosure-row]:hover, @hover [data-chat-flow] [data-disclosure-row]:hover, @hover [data-variant="bash"][data-expandable]:hover, @hover [data-variant="think"] [data-disclosure-row]:hover',
    'color: var(--m-ink);',
  ],
  [
    '{disclosure.leading}, {bash.leading}',
    'display: inline-grid; place-items: center; flex: none; width: 18px; height: 18px;' +
      'border-radius: 0; background: none; box-shadow: none; color: inherit; opacity: 0.9;',
  ],
  [
    '[data-slot="tool.call.toolview"] [data-variant][aria-expanded="true"], [data-disclosure-row][aria-expanded="true"]',
    'color: var(--m-ink); background: none; box-shadow: none;',
  ],
  [
    '{toolrow.bodyWrap}, {bash.bodyWrap}',
    'border: 0; border-left: 2px solid var(--m-ink-3); border-radius: 0 4px 4px 0;' +
      'margin-left: 6px; background: color-mix(in srgb, var(--m-slot) 55%, transparent);',
  ],
  [
    '[data-slot="tool.call.toolview"] [data-variant][data-state="error"] [data-disclosure-row], [data-slot="tool.call.toolview"] [data-variant="bash"][data-state="error"]',
    'box-shadow: inset 3px 0 0 var(--dsw-alias-state-error-primary), inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent);',
  ],
  [
    '[data-slot="tool.call.toolview"] [data-variant][data-state="running"] [data-disclosure-row], [data-slot="tool.call.toolview"] [data-variant="bash"][data-state="running"]',
    'box-shadow:inset 2px 0 var(--m-light); color:var(--m-brand);',
  ],

  /* Assistant markdown */
  [
    '{markdown.markdown} h1, {markdown.markdown} h2, {markdown.markdown} h3, {markdown.markdown} h4',
    'color: var(--m-ink);',
  ],
  ['{markdown.markdown} h2', 'display: flex; align-items: center; gap: 8px;'],
  [
    '{markdown.markdown} h2::before',
    `content: ""; flex: none; width: 15px; height: 15px; background: var(--m-brand); ${ORNAMENT_MASK}`,
  ],
  [
    '{markdown.markdown} :not(pre) > code',
    'border: 1px solid var(--m-ink-3); background: var(--m-slot); box-shadow: inset 0 1px 0 var(--m-bevel-lo);',
  ],
  [
    '{markdown.markdown} blockquote',
    'border-left: 3px solid var(--m-brand); background: var(--m-plate-soft);' +
      'border-radius: 0 8px 8px 0; padding: 6px 12px;',
  ],
  ['{markdown.markdown} hr', 'border-top: 2px dotted var(--m-ink-3);'],
  ['{markdown.markdown} th', 'background: var(--m-plate-soft);'],
  ['{markdown.markdown} li::marker', 'color: var(--m-brand);'],
  ...MARKDOWN_RULES,
  [
    '.md-code-block.md-code-block',
    `${silhouette} border:var(--m-frame);background:var(--m-code);overflow:hidden;box-shadow:var(--m-sill),var(--m-float);`,
  ],
  ['.md-code-block.md-code-block pre', 'background:var(--m-code);'],
  [
    tripleAttributes('[data-code-block-banner]'),
    'background:var(--m-inlay),var(--m-corner),var(--m-reflection),var(--m-plate-soft);color:var(--m-ink);border-bottom:var(--m-frame);box-shadow:inset 0 1px #ffffff26;font-weight:600;',
  ],
  ['[data-code-block-banner] *', 'color:inherit;'],

  /* Keep the outer box unclipped for the companion overlay and focus ring. */
  [
    tripleAttributes('[data-composer-card]'),
    `${panel} position:relative;${etched}box-shadow:var(--m-polish),var(--m-sill),var(--m-depth);`,
  ],
  [
    `${tripleAttributes('[data-composer-card]')}:focus-within`,
    'border-color:var(--m-light);box-shadow:var(--m-polish),var(--m-sill),var(--m-halo);',
  ],
  [
    '{composer.primary}',
    'border:var(--m-frame);border-radius:11px;corner-shape:squircle;background:linear-gradient(155deg,var(--m-go-1),var(--m-go-2));color:var(--m-go-ink);box-shadow:var(--m-polish),0 2px var(--m-ink-2);',
  ],
  [
    '{composer.primary}[aria-label="停止生成"], {composer.primary}[aria-label="Stop generating"]',
    'background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-label-on-color);',
  ],
  ['@hover {composer.primary}:hover:not(:disabled)', 'filter: brightness(1.08);'],
  [
    '{composer.primary}:active:not(:disabled)',
    'transform:translateY(2px);box-shadow:var(--m-polish);',
  ],
  [
    '{composer.add}, {model.trigger}, {permission.trigger}, [data-composer-card] button[aria-haspopup]:not([data-bar])',
    'border-radius:9px;background:transparent;box-shadow:none;color:var(--m-ink-soft);',
  ],
  [
    '@hover {composer.add}:hover:not(:disabled), @hover [data-composer-card] button[aria-haspopup]:not([data-bar]):hover',
    'background:var(--m-plate-soft);color:var(--m-ink);',
  ],
  ['{meter.track}', 'background: var(--m-slot); box-shadow: var(--m-slot-bevel);'],
  ['{meter.fill}', 'background: linear-gradient(90deg, var(--m-go-2), var(--m-go-1));'],
  [
    '[data-composer-stat] {statpill.pill}',
    'border: 1px solid var(--m-ink-3); background: var(--m-plate-soft);',
  ],
  ['{goal.bar}, [data-testid="todo-panel"], {queue.panel}, [data-team-panel]', panel],
  [tripleAttributes('[data-changed-files]'), `${panel}padding:8px;`],
  [
    `${tripleAttributes('[data-changed-files]')} li > button`,
    'background:none;border:0;border-radius:8px;padding:4px 8px;',
  ],
  [
    tripleAttributes('[data-presented-files-row]'),
    'border:0;background:none;box-shadow:none;padding:0;gap:8px;',
  ],
  ...fileSlots,
  [
    tripleAttributes('[data-presented-file]'),
    `${panel}padding:8px;box-shadow:var(--m-polish),var(--m-float);`,
  ],
  [
    `${tripleAttributes('[data-presented-file]')} > button[title] + span`,
    'background:color-mix(in srgb,var(--m-loot,var(--m-brand)) 14%,var(--m-surf));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--m-loot,var(--m-brand)) 32%,transparent);border-radius:9px;display:grid;place-items:center;width:34px;height:34px;flex:none;',
  ],
  [
    `@hover ${tripleAttributes('[data-presented-file]')}:hover, @hover ${tripleAttributes('[data-changed-files]')} li > button:hover`,
    'background:var(--m-plate-soft);border-color:var(--m-light);',
  ],
  ['{approval.card}, {questions.card}, {planreview.card}', panel],

  /* Menus, tooltips, toasts, dialogs */
  [
    '[data-menu-material]',
    `${silhouette}border:var(--m-frame);background:var(--m-inlay),var(--m-cap),var(--m-paper);box-shadow:var(--m-polish),var(--m-sill),var(--m-depth);`,
  ],
  [
    '[data-menu-material] [role="menuitem"]:hover:not(:disabled):not([aria-disabled="true"]):not([data-disabled]), [data-menu-material] [role="menuitem"]:focus-visible:not(:disabled):not([aria-disabled="true"]):not([data-disabled])',
    'border-radius:8px;corner-shape:var(--m-shape);background:linear-gradient(105deg,var(--m-plate-soft-2),var(--m-plate-soft));box-shadow:inset 2px 0 var(--m-light);',
  ],
  [
    '[data-menu-material] [data-menu-group-heading]',
    'color: var(--m-brand); font-weight: 700; letter-spacing: 0.04em;',
  ],
  [
    'span[role="tooltip"]',
    'border: 1px solid color-mix(in srgb, var(--dsw-alias-tooltip-label) 28%, transparent); box-shadow: 0 2px 0 rgba(0, 0, 0, 0.25);',
  ],
  ['{toast.toast}', 'border:var(--m-frame);border-radius:12px;box-shadow:var(--m-depth);'],
  [
    '{dialog.dialog}',
    'border:var(--m-frame);box-shadow:var(--m-depth);border-radius:var(--m-radius);corner-shape:var(--m-shape);',
  ],
  [
    '{dialog.header}',
    'background: var(--m-plate-fill);' + 'color: var(--m-plate-ink); border-bottom:var(--m-frame);',
  ],
  ['{dialog.header} {dialog.close}', 'color: inherit;'],
  ['{dialog.title}', 'font-weight:650;text-shadow:none;'],
  [
    '[data-shortcut-modal="settings"]',
    'border:var(--m-frame);box-shadow:var(--m-depth);border-radius:var(--m-radius);corner-shape:var(--m-shape);',
  ],
  [
    '[data-shortcut-modal="settings"] nav button[aria-current="true"]',
    'background: linear-gradient(180deg, var(--m-plate-soft-2), var(--m-plate-soft));' +
      'box-shadow: inset 3px 0 0 var(--m-brand); font-weight: 700;',
  ],

  /* Controls */
  [
    '{button.button}{button.primary}',
    'background: var(--m-plate-fill);' +
      'border: var(--m-frame); color: var(--m-plate-ink); font-weight: 700;' +
      'box-shadow: var(--m-bevel), var(--m-lip-shadow);',
  ],
  ['@hover {button.button}{button.primary}:hover:not(:disabled)', 'filter: brightness(1.08);'],
  [
    '{button.button}{button.primary}:active:not(:disabled)',
    'transform:translateY(1px);box-shadow:var(--m-polish);',
  ],
  [
    '{button.button}{button.outline}',
    'border: var(--m-frame); background: linear-gradient(180deg, var(--m-surf-hi), var(--m-surf));' +
      'box-shadow:var(--m-polish),var(--m-float);',
  ],
  [
    '@hover {button.button}{button.ghost}:hover:not(:disabled), @hover {button.button}{button.toolbar}:hover:not(:disabled)',
    'background: var(--m-plate-soft);',
  ],
  [
    '{input.wrap}',
    'border: 1px solid var(--m-ink-2); background: var(--m-slot); box-shadow: var(--m-slot-bevel);',
  ],
  [
    '{input.wrap}:focus-within',
    'border-color: var(--m-brand); box-shadow: var(--m-slot-bevel), 0 0 0 2px color-mix(in srgb, var(--m-brand) 22%, transparent);',
  ],
  ['button[role="switch"]', 'border: 1px solid var(--m-ink-2);'],
  ['button[role="switch"][aria-checked="true"]', 'background: var(--m-plate-fill);'],
  ['{switch.thumb}', 'box-shadow: 0 1px 0 var(--m-ink-3);'],

  /* Right sidebar */
  [
    '[data-sidebar-right-panel]:not([aria-hidden="true"])',
    'border-left: var(--m-fw) solid var(--m-ink-2);',
  ],
  ['[data-dockkit-tab][aria-selected="true"]', 'color: var(--m-brand); font-weight: 700;'],
]

/** Repeat every attribute selector in a template three times, so a rule
 * built from stable hooks outranks a single-class rule from the client
 * whatever the source order. */
function tripleAttributes(template) {
  return template.replace(/\[[a-z-]+(?:="[^"]*")?\]/g, (selector) => selector.repeat(3))
}

/**
 * Glass panels for the frame-wide backdrop. `blur` is false in the
 * performance mode, where the panels are plain translucent fills.
 * @param blur - whether the panels blur what is behind them.
 * @returns skin rules.
 */
function backdropRules(blur) {
  const glass = blur
    ? ' -webkit-backdrop-filter: blur(var(--m-blur)) saturate(1.12);' +
      ' backdrop-filter: blur(var(--m-blur)) saturate(1.12);'
    : ''
  return [
    [
      tripleAttributes(
        '[data-slot="root"], [data-slot="main"], [data-slot="main.conversation"], [data-slot="conversation.view"], [data-slot="conversation.session"], [data-slot="rightbar"]',
      ),
      'background: transparent;',
    ],
    [
      tripleAttributes('[data-slot="sidebar"]'),
      `background:var(--m-side-light),var(--m-glass-sidebar);${glass}`,
    ],
    // The slot anchor can be a display:contents wrapper, so the visible column
    // needs the glass itself; otherwise the wallpaper runs unblurred under the
    // session rows while the header and chat column are frosted.
    ['{layout.sidebarCol}', `background:var(--m-side-light),var(--m-glass-sidebar);${glass}`],
    [
      tripleAttributes('[data-conversation-scroll]'),
      `background:var(--m-reading-light),var(--m-glass-flow);${glass}`,
    ],
    // A global panel (Plugins, Plugin market, and every other page the client
    // mounts into its `main` slot) replaces the conversation but keeps the
    // same transparent main area, so its text would sit straight on the
    // picture. The layout marks that state with `data-global-panel` on the
    // main panel; give it the reading glass so those pages stay legible.
    //
    // The glass is a layer behind the page, not a filter on the panel itself.
    // A `backdrop-filter` on the panel makes it a backdrop root, and a nested
    // filter inside it (the sticky bar below) then cannot see the rows that
    // scroll under it. It would also turn the panel into the containing block
    // for the page's fixed elements. The layer avoids both.
    [tripleAttributes('[data-global-panel]'), 'position: relative; isolation: isolate;'],
    [
      `${tripleAttributes('[data-global-panel]')}::before`,
      'content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;' +
        `background:var(--m-reading-light),var(--m-glass-flow);${glass}`,
    ],
    // The Plugins page's sticky bar paints its strip with the base background,
    // which the frame-wide backdrop makes transparent, so rows scrolling under
    // it would collide with the tabs. At rest the strip stays transparent and
    // unblurred, so the header shares the panel glass without a seam. Once the
    // page scrolls (`data-scrolled`) the strip frosts what passes beneath with
    // a strong blur, so the bar reads as the same glass as the page instead of
    // an opaque band. While the bar is still collapsing it fades out at its
    // lower edge, where no border marks it; the collapsed bar ends at the
    // client's own hairline and keeps the frost to the edge. Performance mode
    // has no blur to hide the rows, so there the strip falls back to the card
    // glass.
    [
      tripleAttributes('[data-plugin-bar]::before'),
      'background: transparent; transition: background-color 160ms ease;',
    ],
    [
      `${tripleAttributes('[data-plugin-bar]')}[data-scrolled]::before`,
      blur
        ? 'background: transparent;' +
          ' -webkit-backdrop-filter: blur(24px) saturate(1.12);' +
          ' backdrop-filter: blur(24px) saturate(1.12);'
        : 'background: var(--m-glass-card);',
    ],
    ...(blur
      ? [
          [
            `${tripleAttributes('[data-plugin-bar]')}[data-scrolled]:not([data-compact])::before`,
            ' -webkit-mask: linear-gradient(180deg, #000 calc(100% - 14px), transparent);' +
              ' mask: linear-gradient(180deg, #000 calc(100% - 14px), transparent);',
          ],
        ]
      : []),
    [
      tripleAttributes('[data-composer-card]'),
      `background: var(--m-facets),var(--m-reflection),linear-gradient(180deg, var(--m-glass-card-hi), var(--m-glass-card));${glass}`,
    ],
    ['{conversation.header}', `background: var(--m-glass-header);${glass}`],
    [
      tripleAttributes('[data-sidebar-right-panel]:not([aria-hidden="true"])'),
      `background:var(--m-side-light),var(--m-glass-sidebar);${glass}`,
    ],
  ]
}

/** Classic window frames: scene-specific rims and corner details. */
const FRAME_RULES = [
  [
    `{dialog.dialog}, ${tripleAttributes('[data-shortcut-modal="settings"]')}`,
    `${silhouette}border:1px solid var(--m-edge);box-shadow:var(--m-polish),var(--m-depth);`,
  ],
  ['{approval.card}, {questions.card}, {planreview.card}', etched],
  [
    '{dialog.header}',
    'background:var(--m-inlay),var(--m-cap),var(--m-plate-fill);border-bottom:1px solid var(--m-edge);box-shadow:var(--m-polish);border-radius:inherit;border-bottom-left-radius:0;border-bottom-right-radius:0;corner-shape:var(--m-shape);',
  ],
]

const PRESS_RULES = [
  ['{button.button}:active:not(:disabled)', 'transform: translateY(1px);'],
  ['button[role="switch"]:active', 'transform: translateY(1px);'],
  ['button[role="switch"]:active {switch.thumb}', 'transform: scale(0.9);'],
  [
    `${tripleAttributes('[data-conversation-tabs]')} button[role="tab"]:active`,
    'transform: translateY(1px);',
  ],
  [
    '@hover {composer.primary}:hover:not(:disabled), @hover {button.button}:hover:not(:disabled), @hover button[role="switch"]:hover, @hover [data-conversation-tabs] button[role="tab"]:hover',
    'filter:brightness(1.06);',
  ],
]

// A single collapsed task rail can share its row with the hero. Keep the
// regular clearance for a patrol, expanded tasks and additional dock panels.
// Newer clients mount every dock entry in a [data-slot-item] anchor, so the
// rail is either the outlet's only child or its only non-empty slot item.
function compactTaskCss(stack) {
  const dock = '[data-slot="conversation.input.dock"]'
  const task = '[data-testid="todo-panel"]'
  const item = '[data-slot-item]'
  const pet = ':has([data-maple-pets]):not(:has([data-maple-pets] [data-kind="monster"]))'
  const soloOld = `${stack}:has(> ${dock} > ${task}:only-child button[aria-expanded="false"])${pet}`
  const soloNew = `${stack}:has(> ${dock} > ${item}:not(:empty) > ${task}:only-child button[aria-expanded="false"]):not(:has(> ${dock} > ${item}:not(:empty) ~ ${item}:not(:empty)))${pet}`
  return `
${stack}:has([data-maple-pets]) { container: maple-stack / inline-size; }
@container maple-stack (min-width: 460px) {
  ${soloOld} > ${dock} > ${task}, ${soloNew} > ${dock} > ${item} > ${task} {
    width:calc(100% - 2 * var(--dsh-composer-side-clearance,16px) - 4 * var(--dsh-composer-dock-inset,8px) - 56px);
    max-width:calc(var(--dsh-chat-content-width,748px) - 56px);translate:28px 0;
  }
  ${soloOld} > [data-slot="conversation.composer.bar"] > :has([data-maple-pets]), ${soloNew} > [data-slot="conversation.composer.bar"] > :has([data-maple-pets]) { margin-top:6px; }
  ${soloOld} [data-maple-pets] .m-pet[data-kind="hero"], ${soloNew} [data-maple-pets] .m-pet[data-kind="hero"] { left:6px;width:52px; }
  ${soloOld} [data-maple-pets] .m-pet-body > :is(img,svg), ${soloNew} [data-maple-pets] .m-pet-body > :is(img,svg) { width:100%;height:46px;object-fit:contain;object-position:center bottom; }
  ${soloOld} [data-maple-pets] .m-pet-bubble, ${soloNew} [data-maple-pets] .m-pet-bubble { left:100%;bottom:54%;margin:0;scale:.85; }
}
`
}

/** Room for the companions: the conversation keeps a gutter at its end so
 * the last row never hides behind a standing sprite, and the composer
 * sheds its corner ornament. */
const PET_RULES = [
  // Both slots use display:contents. Reserve headroom on the actual composer
  // only if a task panel and a companion are present at the same time. Match
  // descendants because newer clients wrap each entry in a [data-slot-item].
  [
    '[data-slot="conversation.input.dock"]:has([data-testid="todo-panel"]) + [data-slot="conversation.composer.bar"] > :has([data-maple-pets]), [data-slot="conversation.input.dock"]:has({goal.bar}) + [data-slot="conversation.composer.bar"] > :has([data-maple-pets]), [data-slot="conversation.input.dock"]:has({queue.panel}) + [data-slot="conversation.composer.bar"] > :has([data-maple-pets])',
    'margin-top:100px;',
  ],
  [
    `${tripleAttributes('[data-slot="conversation.view"]')} > *, ${tripleAttributes('[data-slot="conversation.view"]')} > [data-slot-item] > *`,
    'padding-bottom: 124px;',
  ],
  [`${tripleAttributes('[data-composer-card]')}::before`, 'content: none;'],
  // On the blank-session screen the workspace and preset chips sit right
  // above the composer, so the composer takes a top band for the sprites.
  ['{composer.hero}', 'padding-top: 66px;'],
]

export {
  backdropRules,
  compactTaskCss,
  FRAME_RULES,
  PET_RULES,
  PRESS_RULES,
  SKIN_RULES,
  tripleAttributes,
}
