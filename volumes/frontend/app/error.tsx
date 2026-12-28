'use client'

import { Button, Card, Stack, Title } from '@mantine/core'

import LayoutShell from '@/components/layouts/LayoutShell'

export default function Error({ reset }: { reset: () => void }) {
  return (
    <LayoutShell>
      <Card>
        <Stack gap='xs'>
          <Title order={1} size='h3'>ページの読み込みに失敗しました</Title>
          <Button onClick={reset}>再試行</Button>
        </Stack>
      </Card>
    </LayoutShell>
  )
}
