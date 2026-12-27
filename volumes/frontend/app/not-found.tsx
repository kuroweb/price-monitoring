'use client'

import { Button } from '@mantine/core'
import Link from 'next/link'

import Layout from '@/components/layouts/Layout'

export default function NotFound() {
  return (
    <Layout>
      <div className='card w-full bg-base-300'>
        <div className='card-body'>
          <h1 className='card-title'>ページが見つかりません</h1>
          <p>URLをご確認ください。</p>
          <Button component={Link} href='/product-monitoring/monitors'>モニターへ戻る</Button>
        </div>
      </div>
    </Layout>
  )
}
