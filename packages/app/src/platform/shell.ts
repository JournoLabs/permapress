export async function openExternalUrl(url: string): Promise<void> {
  if (typeof window !== 'undefined' && window.desktop) {
    await window.desktop.openExternal(url)
    return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}
