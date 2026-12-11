import type { ListItem } from '~/helpers/portfolioLists'
import { itemValue } from '~/helpers/portfolioStore'

/** A loaded item's text property as it is now. Not reactive: for labels the page re-renders anyway. */
export function itemText(item: ListItem, propertyName: string): string {
  const value = itemValue(item, propertyName)
  return typeof value === 'string' ? value : ''
}

/** A section's name, or *Untitled* until it has one. */
export function sectionLabel(section: ListItem): string {
  return itemText(section, 'name').trim() || 'Untitled'
}
