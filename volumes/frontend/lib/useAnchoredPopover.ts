import { useCallback, useId, useRef } from 'react'

const GAP = 4

const supportsAnchorPositioning = () =>
  typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('anchor-name', '--a')

const isOpening = (event: Event) => (event as Event & { newState?: string }).newState === 'open'

// popover のメニューをボタンの下（右端そろえ）に出す。anchor positioning が無いブラウザでは popover が画面の中央に出るので、開くときにボタンの位置から置く
export function useAnchoredPopover(prefix: string) {
  const id = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuElementRef = useRef<HTMLUListElement | null>(null)
  const anchorName = `--${prefix}-${id.replace(/[^\w-]/g, '')}`

  // ログイン状態の取得後に描くメニューもあるので、要素が出たときにリスナーを付ける
  const menuRef = useCallback((menu: HTMLUListElement | null) => {
    menuElementRef.current = menu
    if (!menu || supportsAnchorPositioning()) return

    const placeBelow = (event: Event) => {
      const trigger = triggerRef.current
      if (!isOpening(event) || !trigger) return
      const rect = trigger.getBoundingClientRect()
      Object.assign(menu.style, {
        position: 'fixed',
        inset: 'auto',
        margin: '0',
        top: `${rect.bottom + GAP}px`,
        right: `${Math.max(0, window.innerWidth - rect.right)}px`,
      })
    }
    // 開いた後でないと高さが分からないので、下にはみ出すときだけボタンの上へ移す
    const flipIfOverflowing = (event: Event) => {
      const trigger = triggerRef.current
      if (!isOpening(event) || !trigger) return
      const rect = trigger.getBoundingClientRect()
      if (rect.bottom + GAP + menu.offsetHeight > window.innerHeight)
        menu.style.top = `${Math.max(GAP, rect.top - GAP - menu.offsetHeight)}px`
    }

    menu.addEventListener('beforetoggle', placeBelow)
    menu.addEventListener('toggle', flipIfOverflowing)
    return () => {
      menuElementRef.current = null
      menu.removeEventListener('beforetoggle', placeBelow)
      menu.removeEventListener('toggle', flipIfOverflowing)
    }
  }, [])

  return {
    triggerRef,
    menuRef,
    menuId: `${prefix}-${id}`,
    triggerStyle: { anchorName },
    menuStyle: { positionAnchor: anchorName },
    hideMenu: () => menuElementRef.current?.hidePopover(),
  }
}
