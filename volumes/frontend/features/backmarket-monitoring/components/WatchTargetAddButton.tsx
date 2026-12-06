'use client'

import { useState } from 'react'

import WatchTargetFormModal from './WatchTargetFormModal'

const WatchTargetAddButton = () => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <button type='button' className='btn' onClick={() => setIsOpen(true)}>
        収集設定を追加
      </button>
      <WatchTargetFormModal isOpen={isOpen} onClose={() => setIsOpen(false)} mode='create' />
    </>
  )
}

export default WatchTargetAddButton
