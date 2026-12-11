import type { Item } from '@seedprotocol/sdk'
import { accentToSealAtFirstPublish } from '@permapress/imprint'
import { itemValue, setItemValue } from '~/helpers/portfolioStore'
import type { ListItem } from '~/helpers/portfolioLists'

/**
 * `beforePublish` for publications, identities and portfolios (0217). A draft draws a family chosen
 * from its local id; if its owner hasn't picked a colour by the first Publish, that family is
 * written to `accent` so it is sealed, and only the shade moves once the uid exists. It never
 * overwrites a pick, and does nothing once the record has a uid.
 */
export async function sealDraftAccent(item: Item<any>): Promise<void> {
  const accent = itemValue(item as unknown as ListItem, 'accent')
  const family = accentToSealAtFirstPublish({
    seedUid: item.seedUid,
    seedLocalId: item.seedLocalId,
    accent,
  })
  if (family) await setItemValue(item as unknown as ListItem, 'accent', family)
}
