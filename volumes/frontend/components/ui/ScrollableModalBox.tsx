'use client'

import { useId, useLayoutEffect, useRef } from 'react'
import type { FormHTMLAttributes, ReactNode } from 'react'

type ScrollableModalProps = {
  title: string
  onClose: () => void
  children: ReactNode
  open?: boolean
}

// showModal で開くと、フォーカスがモーダル内に閉じ込められ、背面は操作できなくなり、Esc で cancel が届く
export const ScrollableModal = ({ title, onClose, children, open = true }: ScrollableModalProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.showModal()
    return () => {
      dialog.close()
      if (opener?.isConnected) opener.focus()
    }
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className='modal'
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className='modal-box flex max-h-[calc(100dvh-2rem)] flex-col p-0'>
        <div className='flex shrink-0 items-start justify-between gap-2 px-6 pt-6 pb-2'>
          <h2 id={titleId} className='text-lg font-bold'>{title}</h2>
          <button
            type='button'
            onClick={onClose}
            aria-label='閉じる'
            className='btn btn-circle btn-ghost btn-sm shrink-0'
          >
            ✕
          </button>
        </div>
        {children}
      </div>
      <button
        type='button'
        onClick={onClose}
        className='modal-backdrop'
        aria-label='背景から閉じる'
      />
    </dialog>
  )
}

export const ScrollableModalForm = ({
  children,
  className = '',
  ...props
}: FormHTMLAttributes<HTMLFormElement>) => {
  return (
    <form className={`flex min-h-0 flex-1 flex-col ${className}`} {...props}>
      {children}
    </form>
  )
}

export const ScrollableModalBody = ({ children }: { children: ReactNode }) => {
  return (
    <div className='min-h-0 flex-1 overflow-y-auto px-6 pb-4'>
      {children}
    </div>
  )
}

export const ScrollableModalFooter = ({ children }: { children: ReactNode }) => {
  return (
    <div className='shrink-0 border-t border-base-300 px-6 py-4'>
      {children}
    </div>
  )
}
