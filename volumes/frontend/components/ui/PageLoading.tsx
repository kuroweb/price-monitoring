import { Loader } from '@mantine/core'

export default function PageLoading() {
  return (
    <div role='status' className='flex justify-center py-16'>
      <Loader size='lg' aria-hidden='true' />
      <span className='sr-only'>読み込み中</span>
    </div>
  )
}
