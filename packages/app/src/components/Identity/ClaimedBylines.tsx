import { useCallback, useEffect, useState, type FC } from 'react'
import { giveBackByline } from '~/claim/giveBackByline'
import { readKeptByline, type KeptByline } from '~/claim/keptByline'
import { readStandInClaims } from '~/claim/standInClaims'
import { StateAction } from '~/components/imprint'
import { inkVerbClass } from '~/components/ui/button'
import { dayjs } from '~/helpers'
import { featureOn, useFeature } from '~/helpers/features'
import { hostClaimedBy } from '~/helpers/hostListings'
import { cn } from '~/lib/utils'

type Claimed = { standInUid: string; claimUid: string; claimedAt: number; byline: KeptByline }
type Props = { identityUid: string; name: string }

async function read(identityUid: string): Promise<Claimed[]> {
  const uids = await hostClaimedBy(identityUid)
  if (!uids.length) return []
  // Read again by stand-in: this knows what this tab gave back before the indexer does.
  const [states, bylines] = await Promise.all([
    readStandInClaims(uids),
    Promise.all(uids.map((uid) => readKeptByline(uid, { posts: false }))),
  ])
  return uids.flatMap((standInUid, i) => {
    const state = states.get(standInUid)
    const byline = bylines[i]
    if (!byline || state?.kind !== 'claimed') return []
    if (state.identityUid.toLowerCase() !== identityUid.toLowerCase()) return []
    return [{ standInUid, claimUid: state.claimUid, claimedAt: state.claimedAt, byline }]
  })
}

const Bylines: FC<Props> = ({ identityUid, name }) => {
  const [claimed, setClaimed] = useState<Claimed[] | 'failed' | null>(null)
  // Inside the Undo window: the row offers nothing.
  const [giving, setGiving] = useState<string | null>(null)
  const load = useCallback(async () => {
    const next = await read(identityUid).catch((err) => {
      console.warn('Reading claimed bylines failed', err)
      return 'failed' as const
    })
    setClaimed(next)
  }, [identityUid])
  useEffect(() => {
    void load()
  }, [load])

  if (!claimed?.length) return null
  return (
    <section className="mt-10">
      <h2 className="m-0 text-[15px] font-bold tracking-tight text-ink">Claimed bylines</h2>
      {claimed === 'failed' ? (
        <p className="mb-0 mt-1.5 text-[12.5px] text-ink-3">
          Couldn’t read this identity’s claimed bylines. <StateAction onClick={() => void load()}>Try again</StateAction>
        </p>
      ) : (
        <ul className="m-0 mt-3 list-none border-t border-rule p-0">
          {claimed.map(({ standInUid, claimUid, claimedAt, byline }) => (
            <li key={standInUid} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-rule py-3">
              <div className="min-w-0 flex-1 basis-60">
                <div className="font-semibold text-ink">{byline.name}</div>
                <div className="text-[12.5px] text-ink-3">
                  {byline.publicationName}’s posts by {byline.name} name {name} since{' '}
                  {dayjs(claimedAt * 1000).format('D MMM YYYY')}.
                </div>
              </div>
              {giving === claimUid ? null : (
                <button
                  type="button"
                  className={cn(inkVerbClass, 'border-0 bg-transparent px-0 py-0.5 text-[12.5px]')}
                  onClick={() => {
                    setGiving(claimUid)
                    giveBackByline({
                      claimUid,
                      byline,
                      undone: () => setGiving(null),
                      done: async () => {
                        await load()
                        setGiving(null)
                      },
                    })
                  }}
                >
                  Give back the byline
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * The kept bylines this identity has claimed, each with its way back (0348). Nothing with none.
 * `stand-ins` is read by its flag alone: what it needs of the API is for keeping bylines, not for
 * giving one back.
 */
const ClaimedBylines: FC<Props> = (props) =>
  useFeature('stand-in-claims') && featureOn('stand-ins') ? <Bylines {...props} /> : null

export default ClaimedBylines
