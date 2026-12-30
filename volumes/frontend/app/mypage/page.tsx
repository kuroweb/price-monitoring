import { cookies } from 'next/headers'

import Layout from '@/components/layouts/Layout'
import { getCurrentUser } from '@/features/auth/api/currentUser'
import MyPage from '@/features/auth/components/MyPage'

const Page = async () => {
  // ログイン状態は BFF のセッション Cookie にあるので、サーバーから呼ぶときも引き継ぐ
  const response = await getCurrentUser((await cookies()).toString())
  if (!response.data) throw new Error('ユーザー情報を取得できませんでした')

  return <Layout><MyPage currentUser={response.data.currentUser} /></Layout>
}

export default Page
