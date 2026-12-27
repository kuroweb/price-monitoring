'use client'

import { Button } from '@mantine/core'

import Layout from '@/components/layouts/Layout'

export default function Error({ reset }: { reset: () => void }) {
  return (
    <Layout>
      <div className='card w-full bg-base-300'>
        <div className='card-body'>
          <h1 className='card-title'>ページの読み込みに失敗しました</h1>
          <Button onClick={reset}>再試行</Button>
        </div>
      </div>
    </Layout>
  )
}
