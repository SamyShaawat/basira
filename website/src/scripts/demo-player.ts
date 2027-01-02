// See components/Player.astro. Chapters are changed in this page, so that the next one can play
// without a new page, and every state has an address: ?chapter=<id>&t=<seconds>.
import { length } from '../lib/video'

type Entry = {
  id: string
  title: string
  description: string
  guide: string | null
  page: string
  video: { src: string; poster: string; captions: string; facts: string; seconds: number } | null
}

class DemoPlayer extends HTMLElement {
  private entries: Entry[] = []
  private index = 0

  connectedCallback() {
    this.entries = JSON.parse(this.dataset.entries!)
    this.index = Number(this.dataset.index)
    // While nothing is recorded there is no video and there are no controls for one.
    const video = this.querySelector('video')
    if (video) this.controls(video)

    // The links of the chapter list and of previous and next, wherever they are on the page.
    document.addEventListener('click', (event) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-chapter]')
      if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      const index = this.indexOf(link.dataset.chapter)
      if (index < 0) return
      event.preventDefault()
      history.pushState(null, '', this.address(index))
      this.show(index)
    })
    addEventListener('popstate', () => this.fromAddress())
    if (new URLSearchParams(location.search).has('chapter')) this.fromAddress()
  }

  private controls(video: HTMLVideoElement) {
    this.find('.controls').hidden = false
    const speed = this.find<HTMLSelectElement>('select')
    speed.addEventListener('change', () => {
      // The default, so that the speed stays for the next chapter.
      video.defaultPlaybackRate = video.playbackRate = Number(speed.value)
    })
    video.addEventListener('error', () => (this.find('.failed').hidden = false))
    video.addEventListener('ended', () => this.onward())
    this.find('.share').addEventListener('click', () => this.share(video))
  }

  private find<E extends HTMLElement = HTMLElement>(selector: string) {
    return this.querySelector<E>(selector)!
  }

  private indexOf(id: string | null | undefined) {
    return this.entries.findIndex((entry) => entry.id === id)
  }

  private address(index: number, seconds = 0) {
    const time = seconds >= 1 ? `&t=${Math.floor(seconds)}` : ''
    return `${this.dataset.home}?chapter=${this.entries[index]!.id}${time}`
  }

  /** The chapter and the moment that the address names; anything it names wrongly is left out. */
  private fromAddress() {
    const query = new URLSearchParams(location.search)
    const named = this.indexOf(query.get('chapter'))
    const index = named < 0 ? Number(this.dataset.index) : named
    this.show(index)
    const seconds = Number(query.get('t'))
    const video = this.entries[index]!.video
    if (named < 0 || !video || !(seconds > 0 && seconds < video.seconds)) return
    // Before anything is loaded, this is where playing will start.
    this.find<HTMLVideoElement>('video').currentTime = seconds
    this.find('.status').textContent = `Starts at ${length(seconds)}.`
  }

  private show(index: number) {
    this.index = index
    const entry = this.entries[index]!
    const video = this.querySelector('video')
    if (video) this.load(video, entry)
    this.find('.facts').hidden = !entry.video
    this.find('.unrecorded').hidden = !!entry.video

    this.find('h2').textContent = entry.title
    this.find('.description').textContent = entry.description
    this.find('.guide').hidden = !entry.guide
    if (entry.guide) this.find<HTMLAnchorElement>('.guide a').href = entry.guide
    for (const [rel, other] of [['prev', this.entries[index - 1]], ['next', this.entries[index + 1]]] as const) {
      const link = this.find<HTMLAnchorElement>(`a[rel="${rel}"]`)
      link.parentElement!.hidden = !other
      if (!other) continue
      link.href = other.page
      link.dataset.chapter = other.id
      link.querySelector('span')!.textContent = other.title
    }
    for (const link of document.querySelectorAll<HTMLAnchorElement>('nav a[data-chapter]'))
      link.toggleAttribute('aria-current', false)
    document.querySelector(`nav a[data-chapter="${entry.id}"]`)?.setAttribute('aria-current', 'page')
    document.title = `${entry.title}: Basira demo`
    // A "previous" or "next" that is gone must not take the keyboard's place with it.
    if (document.activeElement?.closest('[hidden]')) this.find('h2').focus()
  }

  private load(video: HTMLVideoElement, entry: Entry) {
    video.pause()
    video.replaceChildren()
    if (entry.video) {
      video.poster = entry.video.poster
      video.src = entry.video.src
      const track = document.createElement('track')
      Object.assign(track, { kind: 'captions', srclang: 'en', label: 'English', src: entry.video.captions })
      video.append(track)
      this.find<HTMLAnchorElement>('.file').href = entry.video.src
      this.find('.facts span').textContent = entry.video.facts
    } else {
      video.removeAttribute('src')
      video.load()
    }
    video.setAttribute('aria-label', entry.title)
    this.find('.recorded').hidden = !entry.video
    this.find('.failed').hidden = true
    this.find('.status').textContent = ''
  }

  /** The next chapter that has a video, if the visitor asked for it. */
  private onward() {
    if (!this.find<HTMLInputElement>('.onward').checked) return
    const index = this.entries.findIndex((entry, at) => at > this.index && entry.video && entry.id !== 'full')
    if (index < 0) return
    history.pushState(null, '', this.address(index))
    this.show(index)
    // The browser may refuse to start by itself; the visitor then presses Play.
    this.find<HTMLVideoElement>('video').play().catch(() => {})
  }

  private async share(video: HTMLVideoElement) {
    const address = this.address(this.index, video.currentTime)
    history.replaceState(null, '', address)
    const status = this.find('.status')
    try {
      await navigator.clipboard.writeText(location.origin + address)
      status.textContent = 'Link copied.'
    } catch {
      status.textContent = 'The link is in the address bar.'
    }
  }
}

customElements.define('demo-player', DemoPlayer)
