import { FC } from 'react'
import { useItem } from '@seedprotocol/react'
import { getCorrectId } from '@seedprotocol/sdk'
import { PARAM_TO_MODEL } from '~/helpers/breadcrumbConfig'
import { shortenHex } from '@permapress/imprint'

type BreadcrumbEntityLabelProps = {
  paramName: string
  paramValue: string
}

const BreadcrumbEntityLabel: FC<BreadcrumbEntityLabelProps> = ({
  paramName,
  paramValue,
}) => {
  const config = PARAM_TO_MODEL[paramName]
  if (!config) {
    return <>{shortenHex(paramValue)}</>
  }
  return <ItemLabel config={config} paramValue={paramValue} />
}

/** The item's first non-empty label property; an untitled record shows its shortened id. */
const ItemLabel: FC<{
  config: (typeof PARAM_TO_MODEL)[string]
  paramValue: string
}> = ({ config, paramValue }) => {
  const { localId: seedLocalId, uid: seedUid } = getCorrectId(paramValue)
  const { item, isLoading } = useItem({
    modelName: config.modelName,
    seedLocalId,
    seedUid,
  })

  if (isLoading) {
    return <span className="text-muted-foreground">…</span>
  }

  const label =
    config.labelProperties
      .map((prop) => (item as unknown as Record<string, unknown>)?.[prop])
      .find((v) => v != null && String(v).trim() !== '') ?? shortenHex(paramValue)

  return <>{String(label)}</>
}

export default BreadcrumbEntityLabel
