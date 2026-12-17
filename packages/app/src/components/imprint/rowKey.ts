/**
 * Whether a key pressed on a clickable Row opens it: Enter or Space on the row itself.
 * Keys pressed in the row's own buttons and menus bubble up here too (React carries
 * them through Radix's portal), and those belong to the control that has focus.
 */
export function rowKeyActivates(e: {
  key: string
  target: EventTarget | null
  currentTarget: EventTarget | null
}): boolean {
  if (e.target !== e.currentTarget) return false
  return e.key === 'Enter' || e.key === ' '
}
