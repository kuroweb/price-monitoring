import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom は popover を隠すだけで開けないため、popovertarget のクリックと hidePopover による開閉をインラインの display で再現する
if (typeof document !== 'undefined') {
  HTMLElement.prototype.hidePopover = function () {
    this.style.display = ''
  }
  document.addEventListener('click', (event) => {
    const invoker = (event.target as Element).closest('[popovertarget]')
    const popover = invoker && document.getElementById(invoker.getAttribute('popovertarget') ?? '')
    if (popover) popover.style.display = popover.style.display === 'block' ? '' : 'block'
  })
  // jsdom の dialog には showModal と close が無いため、open 属性の付け外しで開閉を再現する
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
  // Mantine の部品が使う API のうち jsdom に無いものを、Mantine の Vitest の手順どおりに置き換える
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
