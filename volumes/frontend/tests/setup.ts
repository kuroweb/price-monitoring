import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Mantine の部品が使う API のうち jsdom に無いものを、Mantine の Vitest の手順どおりに置き換える
if (typeof document !== 'undefined') {
  const { getComputedStyle } = window
  window.getComputedStyle = (element) => getComputedStyle(element)
  HTMLElement.prototype.scrollIntoView = () => {}
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  })
  if (!document.fonts) {
    Object.defineProperty(document, 'fonts', {
      writable: true,
      value: { addEventListener: () => {}, removeEventListener: () => {} },
    })
  }
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

afterEach(() => {
  cleanup()
})
