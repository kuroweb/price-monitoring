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
}

afterEach(() => {
  cleanup()
})
