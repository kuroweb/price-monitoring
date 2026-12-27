import { Alert, Button, Group } from '@mantine/core'

const AuthenticationError = () => (
  <Alert color='red' className='mb-4'>
    <Group justify='space-between'>
      <span>ログインに失敗しました。もう一度お試しください。</span>
      <Button component='a' href='/auth/auth_provider'>再試行</Button>
    </Group>
  </Alert>
)

export default AuthenticationError
