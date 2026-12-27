'use client'

import { useRef, useState } from 'react'

import { notifications } from '@mantine/notifications'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import SettingRowMenu from '@/components/ui/SettingRowMenu'
import { destroyWatchTarget } from '@/features/backmarket-monitoring/api/actions'
import type { WatchTarget, WatchTargetList } from '@/features/backmarket-monitoring/api/types'
import { crawlIntervalLabel } from '@/features/backmarket-monitoring/lib/crawlIntervals'
import { formatModels } from '@/features/backmarket-monitoring/lib/models'

import WatchTargetFormModal from './WatchTargetFormModal'

interface Props {
  watchTargets: WatchTargetList['watchTargets']
}

const WatchTargetsTable = ({ watchTargets }: Props) => {
  const router = useRouter()
  const [selectedTarget, setSelectedTarget] = useState<WatchTarget | undefined>(undefined)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [deletingTargetId, setDeletingTargetId] = useState<number | undefined>()
  const deletingRef = useRef(false)

  const submitDestroyWatchTarget = async (target: WatchTarget) => {
    if (deletingRef.current) return
    if (!window.confirm(`収集設定「${target.name}」を削除しますか？`)) return
    deletingRef.current = true
    setDeletingTargetId(target.id)
    let succeeded = false
    try {
      const res = await destroyWatchTarget(target.id)

      if (res.status === 200) {
        notifications.show({ color: 'green', message: '収集設定を削除しました' })
      } else {
        notifications.show({ color: 'red', message: '収集設定の削除に失敗しました' })
      }
      succeeded = res.status === 200
    } catch {
      notifications.show({ color: 'red', message: '収集設定の削除に失敗しました' })
    } finally {
      deletingRef.current = false
      setDeletingTargetId(undefined)
    }
    if (!succeeded) return
    router.refresh()
  }

  return (
    <>
      {watchTargets.length === 0 ? (
        <p>収集設定はまだありません。「収集設定を追加」から登録してください。</p>
      ) : (
        // 狭い幅では6列の表だと操作列が画面外に出るので、同じ行を名前と操作を上に置いたカードとして積む
        <div className='overflow-x-auto'>
          <table className='table max-lg:block'>
            <thead className='max-lg:hidden'>
              <tr>
                <th>名前</th>
                <th>出品者ページの URL</th>
                <th>モデル</th>
                <th>取得間隔</th>
                <th>有効</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody className='max-lg:block max-lg:space-y-2'>
              {watchTargets.map((target) => (
                <tr
                  key={target.id}
                  className='max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:gap-x-2 max-lg:rounded-box max-lg:border-0 max-lg:bg-base-100 max-lg:p-3 max-lg:shadow-md max-lg:*:p-0'
                >
                  <td className='whitespace-normal wrap-break-word max-lg:font-semibold'>{target.name}</td>
                  <td className='max-lg:col-start-1'>
                    <Link
                      href={target.sellerUrl}
                      target='_blank'
                      rel='noopener noreferrer'
                      title={target.sellerUrl}
                      className='link-hover link block max-w-xs truncate max-lg:max-w-full max-lg:text-sm'
                    >
                      {target.sellerUrl}
                    </Link>
                  </td>
                  <td className='whitespace-normal wrap-break-word max-lg:col-start-1 max-lg:text-sm'>
                    <span className='lg:hidden'>モデル </span>
                    {formatModels(target.models)}
                  </td>
                  <td className='whitespace-nowrap max-lg:col-start-1 max-lg:text-sm'>
                    <span className='lg:hidden'>取得間隔 </span>
                    {crawlIntervalLabel(target.crawlIntervalMinutes)}
                  </td>
                  <td className='max-lg:col-start-1 max-lg:text-sm'>{target.enabled ? '有効' : '無効'}</td>
                  <td className='w-1/12 max-lg:col-start-2 max-lg:row-start-1 max-lg:row-span-2 max-lg:w-auto'>
                    <SettingRowMenu
                      name={target.name}
                      deleting={deletingTargetId !== undefined}
                      onEdit={() => {
                        setSelectedTarget(target)
                        setEditModalOpen(true)
                      }}
                      onDuplicate={() => {
                        setSelectedTarget(target)
                        setCreateModalOpen(true)
                      }}
                      onDestroy={() => submitDestroyWatchTarget(target)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <WatchTargetFormModal
        isOpen={createModalOpen}
        onClose={() => {
          setCreateModalOpen(false)
          setSelectedTarget(undefined)
        }}
        target={selectedTarget}
        mode='create'
      />
      <WatchTargetFormModal
        isOpen={editModalOpen}
        onClose={() => {
          setEditModalOpen(false)
          setSelectedTarget(undefined)
        }}
        target={selectedTarget}
        mode='edit'
      />
    </>
  )
}

export default WatchTargetsTable
