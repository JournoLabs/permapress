/** A setting the app can't start without is unset. Only a dev build throws it. */
export class MissingSettingError extends Error {
  readonly code = 'SETTING_MISSING'
  constructor(readonly setting: string) {
    super(`${setting} is not set`)
    this.name = 'MissingSettingError'
  }
}

/**
 * Dev builds only: Seed throws `thirdwebClientId or thirdwebSecretKey is required` without a client
 * ID, which names no setting a contributor can look up.
 */
export function requireDevSettings(settings: { VITE_THIRDWEB_CLIENT_ID: string | undefined }): void {
  if (!settings.VITE_THIRDWEB_CLIENT_ID?.trim()) throw new MissingSettingError('VITE_THIRDWEB_CLIENT_ID')
}
