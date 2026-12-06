export default function PageLoading() {
  return (
    <div role='status' className='flex justify-center py-16'>
      <span className='loading loading-spinner loading-lg' aria-hidden='true' />
      <span className='sr-only'>読み込み中</span>
    </div>
  )
}
