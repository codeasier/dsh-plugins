import { bubbleRules } from './rings.js'

const ORNAMENT_MASK =
  'mask: var(--m-ornament) center / contain no-repeat; -webkit-mask: var(--m-ornament) center / contain no-repeat;'

/**
 * The question-and-answer block the assistant raises during a turn.
 *
 * The client renders the user's answers as a user-message bubble, but that
 * bubble does not carry the `data-message-bubble` marker the chat bubble uses,
 * so it used to fall back to the plain client surface. These rules give it the
 * same ring and paper frame, and turn the raw question/answer lines into a
 * quest-paper card: a tagged question with a Q marker and a highlighted answer
 * plate with an A marker. The layout and the DSH structure stay untouched.
 */
const QUESTION_RULES = [
  ...bubbleRules('{question.bubble}'),
  ['{question.bubble}', 'padding: 13px 16px 14px;'],
  ['{question.row}', 'gap: 8px;'],
  ['{question.details}', 'display: grid; gap: 12px; margin: 0;'],
  ['{question.details} > div', 'min-width: 0;'],
  [
    '{question.details} > div + div',
    'padding-top: 12px; border-top: 1px dashed color-mix(in srgb, var(--m-ink-3) 82%, transparent);',
  ],
  [
    '{question.question}',
    'position: relative; display: grid; gap: 5px; margin: 0; padding-left: 29px;' +
      'color: var(--m-ink); font-size: 13px; line-height: 1.65;',
  ],
  [
    '{question.question}::before',
    'content: "Q"; position: absolute; inset-inline-start: 0; top: 0; display: grid; place-items: center;' +
      'width: 20px; height: 20px; border: 1px solid color-mix(in srgb, var(--m-brand) 42%, var(--m-ink-3));' +
      'border-radius: 7px 7px 7px 2px; background: var(--m-plate-soft); color: color-mix(in srgb, var(--m-brand) 80%, var(--m-ink));' +
      'font-size: 11px; font-weight: 700; line-height: 1; box-shadow: inset 0 1px 0 var(--m-bevel-lo);',
  ],
  [
    '{question.header}',
    'display: inline-flex; align-items: center; gap: 5px; width: fit-content; padding: 2px 9px 2px 7px;' +
      'border: 1px solid color-mix(in srgb, var(--m-brand) 34%, var(--m-ink-3)); border-radius: 7px;' +
      'background: linear-gradient(180deg, color-mix(in srgb, var(--m-brand) 12%, var(--m-surf)), var(--m-plate-soft));' +
      'color: color-mix(in srgb, var(--m-brand) 80%, var(--m-ink)); font-size: 11px; font-weight: 700; line-height: 18px; letter-spacing: 0.02em;' +
      'box-shadow: inset 0 1px 0 var(--m-bevel-lo);',
  ],
  [
    '{question.header}::before',
    `content: ""; flex: none; width: 11px; height: 11px; background: var(--m-brand); ${ORNAMENT_MASK} opacity: 0.92;`,
  ],
  ['{question.question} > span:last-child', 'font-weight: 500;'],
  [
    '{question.answer}',
    'display: flex; align-items: flex-start; gap: 8px; margin: 9px 0 0; padding: 8px 11px 8px 8px;' +
      'border: 1px solid color-mix(in srgb, var(--m-brand) 36%, var(--m-ink-3));' +
      'border-inline-start: 3px solid var(--m-brand); border-radius: 4px 10px 10px 4px;' +
      'background: linear-gradient(90deg, color-mix(in srgb, var(--m-brand) 14%, var(--m-surf)), color-mix(in srgb, var(--m-brand) 5%, var(--m-surf)));' +
      'color: var(--m-ink); font-weight: 600; box-shadow: inset 0 1px 0 var(--m-bevel-lo);',
  ],
  [
    '{question.answer}::before',
    'content: "A"; flex: none; display: grid; place-items: center; width: 20px; height: 20px; margin-top: 1px;' +
      'border-radius: 6px 6px 6px 2px; background: linear-gradient(160deg, var(--m-go-1), var(--m-go-2));' +
      'color: var(--m-go-ink); font-size: 11px; font-weight: 700; line-height: 1;' +
      'box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35);',
  ],
  ['{question.text}', 'margin: 0;'],
  ['{question.actions}', 'gap: 4px; padding-right: 6px;'],
  [
    '{question.time}',
    'padding-right: 4px; color: var(--m-ink-soft); font-variant-numeric: tabular-nums;',
  ],
  ['{question.action}', 'color: var(--m-ink-soft);'],
  [
    '@hover {question.action}:hover',
    'color: color-mix(in srgb, var(--m-brand) 80%, var(--m-ink)); background: var(--m-plate-soft);',
  ],
]

export { QUESTION_RULES }
