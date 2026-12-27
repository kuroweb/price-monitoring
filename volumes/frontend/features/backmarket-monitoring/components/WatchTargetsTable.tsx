'use client'

import { useRef, useState } from 'react'

import { Anchor, Box, Table, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useRouter } from 'next/navigation'

import SettingRowMenu from '@/components/ui/SettingRowMenu'
import { destroyWatchTarget } from '@/features/backmarket-monitoring/api/actions'
import type { WatchTarget, WatchTargetList } from '@/features/backmarket-monitoring/api/types'
import { crawlIntervalLabel } from '@/features/backmarket-monitoring/lib/crawlIntervals'
import { formatModels } from '@/features/backmarket-monitoring/lib/models'

import WatchTargetFormModal from './WatchTargetFormModal'
import classes from './WatchTargetsTable.module.css'

const breakWord = { overflowWrap: 'break-word' } as const
const noWrap = { whiteSpace: 'nowrap' } as const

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
        <Text>収集設定はまだありません。「収集設定を追加」から登録してください。</Text>
      ) : (
        // 狭い幅では6列の表だと操作列が画面外に出るので、同じ行を名前と操作を上に置いたカードとして積む
        <Box style={{ overflowX: 'auto' }}>
          <Table className={classes.table}>
            <Table.Thead visibleFrom='lg' style={noWrap}>
              <Table.Tr>
                <Table.Th>名前</Table.Th>
                <Table.Th>出品者ページの URL</Table.Th>
                <Table.Th>モデル</Table.Th>
                <Table.Th>取得間隔</Table.Th>
                <Table.Th>有効</Table.Th>
                <Table.Th>操作</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody className={classes.body}>
              {watchTargets.map((target) => (
                <Table.Tr key={target.id} className={classes.row}>
                  <Table.Td className={classes.name} style={breakWord}>{target.name}</Table.Td>
                  <Table.Td className={classes.detail}>
                    <Anchor
                      href={target.sellerUrl}
                      target='_blank'
                      rel='noopener noreferrer'
                      title={target.sellerUrl}
                      inherit
                      truncate
                      className={classes.url}
                    >
                      {target.sellerUrl}
                    </Anchor>
                  </Table.Td>
                  <Table.Td className={classes.detail} style={breakWord}>
                    <Box component='span' hiddenFrom='lg'>モデル </Box>
                    {formatModels(target.models)}
                  </Table.Td>
                  <Table.Td className={classes.detail} style={noWrap}>
                    <Box component='span' hiddenFrom='lg'>取得間隔 </Box>
                    {crawlIntervalLabel(target.crawlIntervalMinutes)}
                  </Table.Td>
                  <Table.Td className={classes.detail}>{target.enabled ? '有効' : '無効'}</Table.Td>
                  <Table.Td className={classes.actions}>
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
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Box>
      )}
      <WatchTargetFormModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        target={selectedTarget}
        mode='create'
      />
      <WatchTargetFormModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        target={selectedTarget}
        mode='edit'
      />
    </>
  )
}

export default WatchTargetsTable
