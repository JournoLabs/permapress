import { useEffect, useState, type FC } from 'react'
import { fetchApiVersion, type ApiVersionResponse } from '~/helpers/billingApi'
import { SettingFact, SettingRows } from '~/components/ui/switch'
import { formatDeployedVersion } from './versionLabel'

/** What this deployment runs (0260). The web app's values are built in; the API reports its own. */
const VersionsSection: FC = () => {
  const [api, setApi] = useState<ApiVersionResponse | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchApiVersion()
      .then((res) => {
        if (!cancelled) setApi(res)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const apiFact = (value: string | null | undefined): string => {
    if (failed) return 'Unavailable'
    if (!api) return 'Loading'
    return value ?? 'Local'
  }

  return (
    <section>
      <SettingRows className="mt-4">
        <SettingFact
          label="Web app"
          sentence="The build of this app."
          fact={formatDeployedVersion(
            import.meta.env.VITE_BUILD_VERSION,
            import.meta.env.VITE_BUILD_SHA,
          )}
        />
        <SettingFact
          label="API server"
          sentence="The server behind Premium and Auto-publish."
          fact={apiFact(api && formatDeployedVersion(api.version, api.sha))}
        />
        <SettingFact
          label="Seed SDK in the web app"
          sentence="The SDK this app publishes and reads records with."
          fact={import.meta.env.SEED_SDK_VERSION}
        />
        <SettingFact
          label="Seed SDK on the API server"
          sentence="The SDK Auto-publish publishes records with."
          fact={apiFact(api?.seedSdk)}
        />
      </SettingRows>
    </section>
  )
}

export default VersionsSection
