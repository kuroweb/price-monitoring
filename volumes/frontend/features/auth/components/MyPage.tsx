import { getCurrentUser } from '@/features/auth/api/actions'

const MyPage = async () => {
  const { data, error } = await getCurrentUser()
  if (error) throw new Error('ユーザー情報を取得できませんでした')

  return (
    <div className='card bg-base-300'>
      <div className='card-body'>
        <h1 className='card-title'>マイページ</h1>
        {data?.currentUser ? (
          <dl className='grid gap-4 pt-2 sm:grid-cols-2'>
            <div>
              <dt className='text-sm text-base-content/60'>名前</dt>
              <dd className='mt-1 break-words'>{data.currentUser.name}</dd>
            </div>
            <div>
              <dt className='text-sm text-base-content/60'>メールアドレス</dt>
              <dd className='mt-1 break-all'>{data.currentUser.email}</dd>
            </div>
          </dl>
        ) : <a href='/auth/auth_provider' className='link'>ログイン・新規登録</a>}
      </div>
    </div>
  )
}

export default MyPage
