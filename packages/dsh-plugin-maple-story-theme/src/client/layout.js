/**
 * Portrait gutters for the chat column.
 *
 * The assistant portrait stands in the left gutter beside a reply and the
 * player's portrait sits in the right gutter under their bubble. When either
 * portrait is enabled the chat column reserves both gutters, so the content
 * boxes keep the client's own content axis and the composer stays aligned
 * instead of the whole conversation shifting sideways for one portrait.
 */
export const AVATAR_GUTTER = 44

/** Narrow-viewport left gutter, matching the smaller assistant portrait. */
export const AVATAR_GUTTER_COMPACT = 31

/** The conversation's chat column; step-process content reuses data-chat-flow. */
const COLUMN = '[data-chat-flow=""]:not([data-step-process-content])'
const FLOW = '[data-slot="conversation.chat.flow"]'
const USER_SIDE =
  ':not([data-chat-flow-kind="user"]):not([data-chat-flow-kind="steering"]):not([data-chat-flow-kind="question-reply"])'
const ROWS = `:is([data-chat-flow-kind], [data-chat-group-key], [data-chat-running])${USER_SIDE}`

/**
 * Compose the rules that keep every chat row on the shared content axis.
 *
 * Both gutters are reserved whenever either portrait is shown, so the content
 * axis never moves when the user toggles one of them. A user-side row without
 * a portrait (pending echoes, question replies, or a user row while the
 * portrait is off) reserves the right gutter with padding; a durable user row
 * with a portrait reserves it with the avatar column instead.
 *
 * @param options - which portraits are shown: `assistant` (left) and `user` (right).
 * @returns CSS declarations, or an empty string when neither portrait is on.
 */
export function portraitColumnCss({ assistant = false, user = false } = {}) {
  if (!assistant && !user) return ''
  const compact = AVATAR_GUTTER_COMPACT
  const width = (gutter) => `calc(var(--dsh-chat-content-width, 748px) + ${gutter}px)`
  return [
    '/* Portraits stand in the gutters; content keeps the client width axis. */',
    `${COLUMN}{--m-chat-left-gutter:${AVATAR_GUTTER}px;--m-chat-right-gutter:${AVATAR_GUTTER}px;max-width:${width(2 * AVATAR_GUTTER)}}`,
    `@media(max-width:680px){${COLUMN}{--m-chat-left-gutter:${compact}px;max-width:${width(compact + AVATAR_GUTTER)}}}`,
    `${FLOW} > ${ROWS}{padding-inline-start:var(--m-chat-left-gutter,0px);padding-inline-end:var(--m-chat-right-gutter,0px)}`,
    // A user-side row that renders no portrait reserves the right gutter itself.
    `${FLOW} > :is([data-chat-flow-kind="user"], [data-chat-flow-kind="steering"]):not(:has([data-maple-avatar])){padding-inline-end:var(--m-chat-right-gutter,0px)}`,
    `${FLOW} > :is([data-chat-flow-kind="question-reply"], [data-pending-steering], [data-submission-echo]){padding-inline-end:var(--m-chat-right-gutter,0px)}`,
  ].join('\n')
}
