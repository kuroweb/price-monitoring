'use client'

import { useState } from 'react'

import { Anchor, Button } from '@mantine/core'

import CrawlSettingFormModal from './CrawlSettingFormModal'

export default function CrawlSettingAddButton({ inline = false }: { inline?: boolean }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      {inline ? (
        <Anchor component='button' type='button' inherit onClick={() => setOpen(true)}>
          収集設定を追加
        </Anchor>
      ) : (
        <Button variant='default' onClick={() => setOpen(true)}>
          収集設定を追加
        </Button>
      )}
      <CrawlSettingFormModal opened={open} onClose={() => setOpen(false)} />
    </>
  )
}
