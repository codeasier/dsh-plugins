const ornamentMask =
  'mask: var(--m-ornament) center / contain no-repeat; -webkit-mask: var(--m-ornament) center / contain no-repeat;'

/** Reading Markdown, not compact reasoning chrome. Older clients carry a
 * hashed compact class; newer ones also stamp `data-markdown-variant`. */
const rich = '{markdown.markdown}:not({markdown.compact}):not([data-markdown-variant="compact"])'

/** Assistant replies in the chat flow get a quest-paper card; Markdown in
 * documents, plans and tools keeps the same typography without the card. */
const reply = `[data-chat-flow-kind="assistant-step"][data-chat-group-part="response"] ${rich}`

/**
 * The reading layer: a quest-paper card for assistant replies, ornament
 * markers from the scene, plaques for section headings, a scroll-like quote
 * and a framed ledger for tables. It applies to body Markdown; compact
 * reasoning rows and Markdown outside reading contexts keep the base sheet.
 */
const MARKDOWN_RULES = [
  /* The reply card. Its scene corners, highlight and sill match the game
   * windows while the translucent fill keeps the reading glass behind it. */
  [
    reply,
    'position:relative;isolation:isolate;box-sizing:border-box;margin:2px 0 6px;' +
      'padding:clamp(10px,1.1vw,13px) clamp(12px,1.35vw,17px) clamp(12px,1.4vw,15px);' +
      'border:var(--m-frame);border-radius:var(--m-radius);corner-shape:var(--m-shape);' +
      'background:var(--m-facets),var(--m-reflection),linear-gradient(180deg,color-mix(in srgb,var(--m-surf) 90%,transparent),color-mix(in srgb,var(--m-surf) 78%,transparent));' +
      'box-shadow:var(--m-polish),var(--m-sill),var(--m-float);',
  ],
  [
    `${reply}::before`,
    `content:"";position:absolute;right:14px;bottom:9px;width:clamp(30px,3.3vw,42px);height:clamp(30px,3.3vw,42px);background:var(--m-brand);${ornamentMask}opacity:.09;pointer-events:none;z-index:-1;`,
  ],

  /* Headings: a ruled chapter title, a ribboned section, a side-bar
   * subsection and a small tag for h4. The inline ornament is painted on
   * the left padding so mixed inline Markdown keeps flowing naturally. */
  [
    `${rich} h1:not(.sr-only)`,
    'position:relative;display:block;margin:24px 0 12px;padding:0 0 9px 26px;color:var(--m-ink);' +
      'border-bottom:2px solid var(--m-edge);box-shadow:0 1px 0 var(--m-surf-hi);',
  ],
  [
    `${rich} h1:not(.sr-only)::before`,
    `content:"";position:absolute;left:0;top:.38em;width:18px;height:18px;background:var(--m-brand);${ornamentMask}`,
  ],
  [
    `${rich} h2:not(.sr-only)`,
    'position:relative;display:block;margin:20px 0 10px;padding:6px 12px 6px 34px;color:var(--m-ink);' +
      'border-left:3px solid var(--m-brand);border-radius:4px 11px 11px 4px;' +
      'background:linear-gradient(90deg,var(--m-plate-soft-2),color-mix(in srgb,var(--m-plate-soft) 55%,transparent) 70%,transparent);' +
      'box-shadow:inset 0 1px 0 var(--m-bevel-lo);',
  ],
  [
    `${rich} h2:not(.sr-only)::before`,
    `content:"";position:absolute;left:12px;top:50%;translate:0 -50%;width:15px;height:15px;background:var(--m-brand);${ornamentMask}`,
  ],
  [
    `${rich} h3:not(.sr-only)`,
    'position:relative;display:block;margin:17px 0 8px;padding-left:14px;color:var(--m-ink);',
  ],
  [
    `${rich} h3:not(.sr-only)::before`,
    'content:"";position:absolute;left:1px;top:.2em;bottom:.2em;width:3px;border-radius:2px;background:linear-gradient(180deg,var(--m-brand),var(--m-light));',
  ],
  [
    `${rich} h4:not(.sr-only)`,
    'display:block;width:fit-content;margin:14px 0 7px;padding:2px 9px;color:var(--m-ink);' +
      'border:1px solid var(--m-ink-3);border-radius:7px;background:var(--m-plate-soft);' +
      'box-shadow:inset 0 1px 0 var(--m-bevel-lo);',
  ],
  [
    `${rich} h5:not(.sr-only), ${rich} h6:not(.sr-only)`,
    'color:var(--m-ink-soft);letter-spacing:.03em;',
  ],

  /* Bold runs carry a scene-tinted marker stroke; headings keep their own
   * weight and never pick up the highlight. */
  [
    `${rich} strong`,
    'font-weight:700;color:var(--m-ink);' +
      'background:linear-gradient(180deg,transparent 58%,color-mix(in srgb,var(--m-brand) 22%,transparent) 0);' +
      'border-radius:2px;box-decoration-break:clone;-webkit-box-decoration-break:clone;',
  ],
  [
    `${rich} h1 strong, ${rich} h2 strong, ${rich} h3 strong, ${rich} h4 strong, ${rich} h5 strong, ${rich} h6 strong`,
    'background:none;font-weight:inherit;',
  ],
  [`${rich} del`, 'color:var(--m-ink-soft);text-decoration-color:var(--m-brand);'],
  [
    `${rich} a`,
    'font-weight:600;text-decoration-line:underline;text-decoration-style:dotted;' +
      'text-decoration-color:color-mix(in srgb,var(--dsw-alias-link) 42%,transparent);text-underline-offset:3px;',
  ],
  [
    `@hover ${rich} a:hover`,
    'text-decoration-color:var(--dsw-alias-link);background:color-mix(in srgb,var(--m-brand) 9%,transparent);border-radius:4px;',
  ],
  [
    `@hover ${rich} {markdown.fileMention}:hover`,
    'background:color-mix(in srgb,var(--m-brand) 9%,transparent);border-radius:4px;',
  ],

  /* Inline code as a small inlaid chip, tinted by the scene brand. */
  [
    `${rich} :not(pre) > code`,
    'border:1px solid color-mix(in srgb,var(--m-brand) 32%,var(--m-ink-3));' +
      'background:linear-gradient(180deg,color-mix(in srgb,var(--m-brand) 13%,var(--m-surf)),color-mix(in srgb,var(--m-brand) 7%,var(--m-surf)));' +
      'box-shadow:inset 0 1px 0 var(--m-bevel-lo);color:var(--m-ink);border-radius:5px;',
  ],

  /* Lists. Unordered bullets are the scene ornament (leaf, snow, petal,
   * star, clock, bolt or moon); ordered numerals keep the brand accent. */
  [`${rich} ul`, 'list-style:none;margin:10px 0;padding-left:2px;'],
  [`${rich} ul:not(.contains-task-list) > li`, 'position:relative;padding-left:21px;'],
  [
    `${rich} ul:not(.contains-task-list) > li::before`,
    `content:"";position:absolute;left:1px;top:.44em;width:12px;height:12px;background:var(--m-brand);${ornamentMask}opacity:.92;`,
  ],
  [`${rich} ul.contains-task-list`, 'padding-left:0;'],
  [`${rich} ul.contains-task-list > li`, 'padding-left:0;'],
  [`${rich} ol`, 'margin:10px 0;padding-left:24px;'],
  [`${rich} li > ul, ${rich} li > ol`, 'margin-top:5px;margin-bottom:2px;'],
  [`${rich} li::marker`, 'color:var(--m-brand);font-weight:700;'],
  [
    `${rich} input[type="checkbox"]`,
    'appearance:none;-webkit-appearance:none;display:inline-block;position:relative;width:14px;height:14px;' +
      'margin:0 7px 0 0;vertical-align:-2px;border:1px solid var(--m-edge);border-radius:4px;' +
      'background:var(--m-surf);box-shadow:inset 0 1px 0 var(--m-ink-3);',
  ],
  [
    `${rich} input[type="checkbox"]:checked`,
    'border-color:var(--m-brand);background:linear-gradient(180deg,var(--m-plate-1),var(--m-plate-2));' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.35);',
  ],
  [
    `${rich} input[type="checkbox"]:checked::after`,
    'content:"";position:absolute;left:3px;top:0;width:5px;height:8px;' +
      'border:solid var(--m-plate-ink);border-width:0 2px 2px 0;transform:rotate(42deg);',
  ],

  /* Quotes read as a small scroll: brand bar, inset paper and a serif mark. */
  [
    `${rich} blockquote`,
    'position:relative;margin:14px 0;padding:9px 14px 9px 40px;' +
      'border:1px solid var(--m-ink-3);border-left:4px solid var(--m-brand);border-radius:4px 12px 12px 4px;' +
      'background:linear-gradient(100deg,var(--m-plate-soft-2),color-mix(in srgb,var(--m-plate-soft) 35%,transparent));' +
      'box-shadow:inset 0 1px 0 var(--m-bevel-lo);',
  ],
  [
    `${rich} blockquote::before`,
    'content:"“";position:absolute;left:11px;top:3px;font:700 30px/1 Georgia,"Times New Roman",serif;' +
      'color:var(--m-brand);opacity:.55;pointer-events:none;',
  ],
  [`${rich} blockquote > p`, 'margin:8px 0;'],
  [`${rich} blockquote > :first-child`, 'margin-top:0;'],
  [`${rich} blockquote > :last-child`, 'margin-bottom:0;'],

  /* A rule between chapters: a hairline split around the scene ornament. */
  [
    `${rich} hr`,
    'position:relative;height:18px;margin:22px 0;border:0;' +
      'background:linear-gradient(90deg,transparent,var(--m-edge) 14%,var(--m-edge) 43%,transparent 43%,transparent 57%,var(--m-edge) 57%,var(--m-edge) 86%,transparent) center/100% 1px no-repeat;',
  ],
  [
    `${rich} hr::after`,
    `content:"";position:absolute;left:50%;top:50%;translate:-50% -50%;width:14px;height:14px;background:var(--m-brand);${ornamentMask}`,
  ],

  /* Tables as a ruled ledger with a plate header, zebra rows and a quiet
   * hover trace. */
  [
    `${rich} th`,
    'background:linear-gradient(180deg,var(--m-plate-soft-2),var(--m-plate-soft));color:var(--m-ink);' +
      'font-weight:700;border-bottom:2px solid var(--m-edge);',
  ],
  [`${rich} td`, 'border-bottom:1px solid var(--m-ink-3);'],
  [
    `${rich} tbody tr:nth-child(even) td`,
    'background:color-mix(in srgb,var(--m-plate-soft) 42%,transparent);',
  ],
  [`${rich} tr:last-child td`, 'border-bottom:0;'],
  [
    `@hover ${rich} tbody tr:hover td`,
    'background:color-mix(in srgb,var(--m-plate-soft-2) 72%,transparent);',
  ],
  // Wide tables normally break out to the chat column; inside the reply card
  // they stay within the paper and scroll on their own instead.
  [`${reply} .md-table-wide`, 'width:100%;max-width:100%;margin-left:0;padding-left:0;'],

  /* Images get the same little window frame as the rest of the skin. */
  [
    `${rich} img`,
    'border:var(--m-frame);border-radius:var(--m-radius);corner-shape:var(--m-shape);' +
      'background:var(--m-slot);box-shadow:var(--m-polish),var(--m-float);',
  ],

  /* The footnote section closes a long reply like a page footer. */
  [
    `${rich} [data-footnotes]`,
    'margin-top:20px;padding-top:10px;border-top:1px dashed var(--m-ink-3);' +
      'color:var(--m-ink-soft);font-size:.94em;',
  ],
]

export { MARKDOWN_RULES }
