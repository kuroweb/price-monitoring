import { Anchor, Badge, Burger, Group } from '@mantine/core'
import Link from 'next/link'

import AccountStatus from '@/features/auth/components/AccountStatus'

import ColorSchemeToggle from './ColorSchemeToggle'

type Props = {
  mobileOpened: boolean
  onToggleMobile: () => void
  desktopOpened: boolean
  onToggleDesktop: () => void
}

const Header = ({ mobileOpened, onToggleMobile, desktopOpened, onToggleDesktop }: Props) => {
  return (
    <Group h='100%' px='md' gap={0} justify='space-between' wrap='nowrap'>
      <Group gap='sm' wrap='nowrap'>
        <Burger
          opened={mobileOpened}
          onClick={onToggleMobile}
          hiddenFrom='md'
          size='sm'
          aria-label={mobileOpened ? 'メニューを閉じる' : 'メニューを開く'}
          aria-expanded={mobileOpened}
        />
        <Burger
          opened={desktopOpened}
          onClick={onToggleDesktop}
          visibleFrom='md'
          size='sm'
          aria-label={desktopOpened ? 'メニューを閉じる' : 'メニューを開く'}
          aria-expanded={desktopOpened}
        />
        <Anchor component={Link} href='/product-monitoring/monitors' c='bright' underline='never' fz={{ base: 'md', sm: 'xl' }} textWrap='nowrap'>
          Price Monitoring
        </Anchor>
      </Group>
      <Group gap='md' wrap='nowrap' miw={0}>
        {process.env.NEXT_PUBLIC_COMPOSE_PROJECT_NAME && (
          <Badge variant='outline' visibleFrom='lg'>
            {process.env.NEXT_PUBLIC_COMPOSE_PROJECT_NAME}
          </Badge>
        )}
        <AccountStatus />
        <ColorSchemeToggle iconOnly visibleFrom='md' />
      </Group>
    </Group>
  )
}

export default Header
