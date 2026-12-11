export function initBetaForm(root: ParentNode = document): void {
  const form = root.querySelector<HTMLFormElement>('#beta-form')
  const statusEl = root.querySelector<HTMLElement>('#beta-status')
  const submitBtn = root.querySelector<HTMLButtonElement>('#beta-submit')
  if (!form || !statusEl || !submitBtn) return

  let issued: string | null = null

  function setStatus(kind: '' | 'ok' | 'err', message: string) {
    statusEl!.hidden = !message
    statusEl!.className = 'form-status' + (kind ? ` is-${kind}` : '')
    statusEl!.textContent = message
  }

  function refreshChallenge() {
    fetch('/api/beta-signup-challenge', { method: 'GET', credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) return
        const data = (await res.json()) as { issued?: string }
        if (typeof data.issued === 'string' && data.issued) issued = data.issued
      })
      .catch(() => {
        /* submit path will surface a refresh prompt if needed */
      })
  }

  refreshChallenge()

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const email = (form!.elements.namedItem('email') as HTMLInputElement).value.trim()
    const platform = (form!.elements.namedItem('platform') as HTMLSelectElement).value.trim()
    const what = (form!.elements.namedItem('what') as HTMLInputElement).value.trim()
    const company = (form!.elements.namedItem('company') as HTMLInputElement | null)?.value ?? ''

    if (!email) {
      setStatus('err', 'Enter a valid email address.')
      ;(form!.elements.namedItem('email') as HTMLInputElement).focus()
      return
    }
    if (!platform) {
      setStatus('err', 'Choose where you publish now.')
      ;(form!.elements.namedItem('platform') as HTMLSelectElement).focus()
      return
    }

    submitBtn!.disabled = true
    submitBtn!.textContent = 'Sending…'
    setStatus('', '')

    const body: Record<string, string> = { email, platform, what, company }
    if (issued) body.issued = issued

    fetch('/api/beta-signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body),
    })
      .then(async (res) => {
        let data: { error?: string } = {}
        try {
          data = await res.json()
        } catch {
          /* empty */
        }
        return { ok: res.ok, status: res.status, data }
      })
      .then((result) => {
        if (!result.ok) {
          setStatus('err', result.data.error || 'Something went wrong. Try again.')
          submitBtn!.disabled = false
          submitBtn!.textContent = 'Apply for the beta'
          if (result.status === 400) refreshChallenge()
          return
        }
        form!.classList.add('is-done')
        setStatus('ok', "Got it — we'll reply either way.")
      })
      .catch(() => {
        setStatus('err', 'Could not send. Check your connection and try again.')
        submitBtn!.disabled = false
        submitBtn!.textContent = 'Apply for the beta'
      })
  })
}
