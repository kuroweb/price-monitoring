import { Anchor, Box, Card, Flex, Stack, Text, Title } from '@mantine/core'

import { getCurrentUser } from '@/features/auth/api/actions'

const MyPage = async () => {
  const { data, error } = await getCurrentUser()
  if (error) throw new Error('ユーザー情報を取得できませんでした')

  return (
    <Card>
      <Stack gap='xs'>
        <Title order={1} size='h3'>マイページ</Title>
        {data?.currentUser ? (
          <Flex component='dl' direction={{ base: 'column', sm: 'row' }} gap='md' m={0} pt='xs'>
            <Box flex={1} miw={0}>
              <Text component='dt' size='sm' c='dimmed'>名前</Text>
              <Text component='dd' mt={4} style={{ overflowWrap: 'break-word' }}>{data.currentUser.name}</Text>
            </Box>
            <Box flex={1} miw={0}>
              <Text component='dt' size='sm' c='dimmed'>メールアドレス</Text>
              <Text component='dd' mt={4} style={{ wordBreak: 'break-all' }}>{data.currentUser.email}</Text>
            </Box>
          </Flex>
        ) : <Anchor href='/auth/auth_provider'>ログイン・新規登録</Anchor>}
      </Stack>
    </Card>
  )
}

export default MyPage
