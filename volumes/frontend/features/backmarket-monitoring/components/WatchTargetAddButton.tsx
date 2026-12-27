'use client'

import { useState } from 'react'

import { Button } from '@mantine/core'

import WatchTargetFormModal from './WatchTargetFormModal'

const WatchTargetAddButton = () => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button variant='default' onClick={() => setIsOpen(true)}>
        収集設定を追加
      </Button>
      <WatchTargetFormModal isOpen={isOpen} onClose={() => setIsOpen(false)} mode='create' />
    </>
  )
}

export default WatchTargetAddButton
