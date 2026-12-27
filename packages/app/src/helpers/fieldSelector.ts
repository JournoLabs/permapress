/** A field name inside a quoted attribute selector; jsdom has no CSS.escape. */
export const escapeAttr = (value: string) =>
  typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(value) : value.replace(/["\\]/g, '\\$&')
