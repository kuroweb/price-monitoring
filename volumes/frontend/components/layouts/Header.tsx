import { Anchor, Badge, Burger, Group } from '@mantine/core'
import Link from 'next/link'

import AccountStatus from '@/features/auth/components/AccountStatus'

type Props = {
  opened: boolean
  onToggle: () => void
}

const Header = ({ opened, onToggle }: Props) => {
  return (
    <Group h='100%' px='md' justify='space-between' wrap='nowrap'>
      <Group gap='sm' wrap='nowrap'>
        <Burger
          opened={opened}
          onClick={onToggle}
          hiddenFrom='sm'
          size='sm'
          aria-label={opened ? 'メニューを閉じる' : 'メニューを開く'}
          aria-expanded={opened}
        />
        <Anchor component={Link} href='/product-monitoring/monitors' c='bright' underline='never' size='xl'>
          Price Monitoring
        </Anchor>
      </Group>
      <Group gap='md' wrap='nowrap'>
        {process.env.NEXT_PUBLIC_COMPOSE_PROJECT_NAME && (
          <Badge variant='outline' visibleFrom='lg'>
            {process.env.NEXT_PUBLIC_COMPOSE_PROJECT_NAME}
          </Badge>
        )}
        <AccountStatus />
      </Group>
    </Group>
  )
}

export default Header
