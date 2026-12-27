'use client'

import { Button, Card, Stack, Text, Title } from '@mantine/core'
import Link from 'next/link'

import Layout from '@/components/layouts/Layout'

export default function NotFound() {
  return (
    <Layout>
      <Card>
        <Stack gap='xs'>
          <Title order={1} size='h3'>ページが見つかりません</Title>
          <Text>URLをご確認ください。</Text>
          <Button component={Link} href='/product-monitoring/monitors'>モニターへ戻る</Button>
        </Stack>
      </Card>
    </Layout>
  )
}
