'use client'

import { useState } from 'react'

import { Button } from '@mantine/core'

import type { WatchTarget } from '@/features/backmarket-monitoring/api/types'
import WatchTargetFormModal from '@/features/backmarket-monitoring/components/WatchTargetFormModal'

interface Props {
  target: WatchTarget
}

const EditWatchTargetButton = ({ target }: Props) => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button variant='default' onClick={() => setIsOpen(true)}>
        編集
      </Button>
      <WatchTargetFormModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        target={target}
        mode='edit'
      />
    </>
  )
}

export default EditWatchTargetButton
