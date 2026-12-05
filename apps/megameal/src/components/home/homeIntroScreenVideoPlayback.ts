export function createHomeIntroScreenVideoPlayback() {
  let element: HTMLVideoElement | null = null
  let loadedSrc = ''

  function release() {
    if (!element) return
    element.pause()
    element.removeAttribute('src')
    element.load()
    element = null
    loadedSrc = ''
  }

  return {
    get frame() {
      return element && !element.paused && element.readyState >= 2
        ? element
        : null
    },
    sync(src: string, playing: boolean) {
      if (loadedSrc !== src) release()
      if (!playing || !src) {
        element?.pause()
        return
      }

      if (!element) {
        element = document.createElement('video')
        element.muted = true
        element.loop = true
        element.playsInline = true
        element.playbackRate = 0.33
        element.src = src
        loadedSrc = src
      }
      const video = element
      if (!video.paused) return
      void video.play().catch(error => {
        // The destination still remains visible when the browser blocks autoplay.
        if (
          element === video &&
          error.name !== 'AbortError' &&
          error.name !== 'NotAllowedError'
        ) {
          console.error('Could not play the portal screen preview:', error)
        }
      })
    },
    release,
  }
}
