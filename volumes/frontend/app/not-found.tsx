import { Card, Stack, Text, Title } from '@mantine/core'

import Layout from '@/components/layouts/Layout'
import LinkButton from '@/components/ui/LinkButton'

export default function NotFound() {
  return (
    <Layout>
      <Card>
        <Stack gap='xs'>
          <Title order={1} size='h3'>ページが見つかりません</Title>
          <Text>URLをご確認ください。</Text>
          <LinkButton href='/product-monitoring/monitors'>モニターへ戻る</LinkButton>
        </Stack>
      </Card>
    </Layout>
  )
}
