'use client'

import { useRef, useState } from 'react'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'react-toastify'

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
        toast.success('収集設定を削除しました')
      } else {
        toast.error('収集設定の削除に失敗しました')
      }
      succeeded = res.status === 200
    } catch {
      toast.error('収集設定の削除に失敗しました')
    } finally {
      deletingRef.current = false
      setDeletingTargetId(undefined)
    }
    if (!succeeded) return
    router.refresh()
  }

  return (
    <>
      <div className='flex justify-end pb-2'>
        <button className='btn' onClick={() => setCreateModalOpen(true)}>
          収集設定を追加
        </button>
      </div>
      <div className='overflow-x-auto'>
        <table className='table min-w-[720px]'>
          <thead>
            <tr>
              <th>名前</th>
              <th>出品者ページの URL</th>
              <th>モデル</th>
              <th>取得間隔</th>
              <th>有効</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {watchTargets.map((target) => (
              <tr key={target.id}>
                <td className='whitespace-normal wrap-break-word'>{target.name}</td>
                <td>
                  <Link
                    href={target.sellerUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                    title={target.sellerUrl}
                    className='link-hover link block max-w-xs truncate'
                  >
                    {target.sellerUrl}
                  </Link>
                </td>
                <td className='whitespace-normal wrap-break-word'>{formatModels(target.models)}</td>
                <td className='whitespace-nowrap'>
                  {crawlIntervalLabel(target.crawlIntervalMinutes)}
                </td>
                <td>{target.enabled ? '有効' : '無効'}</td>
                <td className='w-1/12'>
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
            {watchTargets.length === 0 && (
              <tr>
                <td colSpan={6} className='py-8 text-center'>
                  収集設定はまだありません。「収集設定を追加」から登録してください。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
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
