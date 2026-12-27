import { Center, Loader, VisuallyHidden } from '@mantine/core'

export default function PageLoading() {
  return (
    <Center role='status' py={64}>
      <Loader size='lg' aria-hidden='true' />
      <VisuallyHidden>読み込み中</VisuallyHidden>
    </Center>
  )
}
