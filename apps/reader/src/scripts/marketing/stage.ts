const DUR = [4200, 4600, 5200, 5000, 6000] as const

export function initStage(root: ParentNode = document): void {
  const scenes = Array.from(root.querySelectorAll<HTMLElement>('.scene'))
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('.rail button'))
  const playbtn = root.querySelector<HTMLButtonElement>('#playbtn')
  const playlabel = root.querySelector<HTMLElement>('#playlabel')
  const screen = root.querySelector<HTMLElement>('#screen')
  if (!playbtn || !playlabel || !screen || scenes.length === 0) return

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let i = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let playing = false

  function show(n: number, replay: boolean) {
    i = n
    scenes.forEach((s, k) => {
      if (k === n) {
        if (replay) {
          s.classList.remove('is-on')
          void s.offsetWidth
        }
        s.classList.add('is-on')
      } else {
        s.classList.remove('is-on')
      }
    })
    buttons.forEach((b, k) => {
      b.setAttribute('aria-current', k === n ? 'true' : 'false')
      const bar = b.querySelector<HTMLElement>('.bar')
      if (!bar) return
      bar.style.transition = 'none'
      bar.style.width = '0'
      if (k === n && playing && !reduce) {
        void bar.offsetWidth
        bar.style.transition = `width ${DUR[n]}ms linear`
        bar.style.width = '100%'
      }
    })
  }

  function advance() {
    show((i + 1) % scenes.length, true)
    queue()
  }

  function queue() {
    if (timer) clearTimeout(timer)
    if (playing && !reduce) timer = setTimeout(advance, DUR[i])
  }

  function setPlaying(v: boolean) {
    playing = v
    playbtn!.classList.toggle('is-playing', v)
    playlabel!.textContent = v ? 'Pause' : 'Play'
    playbtn!.setAttribute('aria-label', v ? 'Pause the sequence' : 'Play the sequence')
    if (v) {
      show(i, true)
      queue()
    } else {
      if (timer) clearTimeout(timer)
      show(i, false)
    }
  }

  buttons.forEach((b, k) => {
    b.addEventListener('click', () => {
      if (timer) clearTimeout(timer)
      show(k, true)
      queue()
    })
  })
  playbtn.addEventListener('click', () => setPlaying(!playing))

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) {
            if (timer) clearTimeout(timer)
          } else if (playing) {
            queue()
          }
        }
      },
      { threshold: 0.25 },
    ).observe(screen)
  }

  if (reduce) {
    show(scenes.length - 1, false)
    setPlaying(false)
  } else {
    show(0, true)
    setPlaying(true)
  }
}
