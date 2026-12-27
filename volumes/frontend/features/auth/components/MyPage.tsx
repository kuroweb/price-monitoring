import { Anchor, Card, Stack, Text, Title } from '@mantine/core'

import { getCurrentUser } from '@/features/auth/api/actions'

const MyPage = async () => {
  const { data, error } = await getCurrentUser()
  if (error) throw new Error('ユーザー情報を取得できませんでした')

  return (
    <Card>
      <Stack gap='xs'>
        <Title order={1} size='h3'>マイページ</Title>
        {data?.currentUser ? (
          <dl className='grid gap-4 pt-2 sm:grid-cols-2'>
            <div>
              <Text component='dt' size='sm' c='dimmed'>名前</Text>
              <dd className='mt-1 break-words'>{data.currentUser.name}</dd>
            </div>
            <div>
              <Text component='dt' size='sm' c='dimmed'>メールアドレス</Text>
              <dd className='mt-1 break-all'>{data.currentUser.email}</dd>
            </div>
          </dl>
        ) : <Anchor href='/auth/auth_provider'>ログイン・新規登録</Anchor>}
      </Stack>
    </Card>
  )
}

export default MyPage
