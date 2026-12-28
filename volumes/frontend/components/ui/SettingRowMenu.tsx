'use client'

import { ActionIcon, Menu } from '@mantine/core'

import MoreIcon from './MoreIcon'

interface Props {
  name: string
  deleting: boolean
  onEdit: () => void
  onDuplicate?: () => void
  onDestroy: () => void
}

export default function SettingRowMenu({ name, deleting, onEdit, onDuplicate, onDestroy }: Props) {
  return (
    <Menu position='bottom-end'>
      <Menu.Target>
        <ActionIcon variant='default' size='lg' aria-label={`${name}の操作`}>
          <MoreIcon />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item onClick={onEdit}>編集</Menu.Item>
        {onDuplicate && <Menu.Item onClick={onDuplicate}>複製</Menu.Item>}
        <Menu.Item color='red' c='red' disabled={deleting} onClick={onDestroy}>
          削除
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}
