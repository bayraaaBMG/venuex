import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom-д canvas, ResizeObserver байхгүй: WebGL-гүй хөтчийн нөхцөлийг мөн төлөөлнө.
HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as typeof window.matchMedia
window.scrollTo = vi.fn() as typeof window.scrollTo

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
})
