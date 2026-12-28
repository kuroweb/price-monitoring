import { type ReactNode, useState } from 'react'

import { Box, type BoxProps, Center, type MantineColorScheme, SegmentedControl, Tooltip, useMantineColorScheme, VisuallyHidden } from '@mantine/core'
import { useIsomorphicEffect } from '@mantine/hooks'

type Props = BoxProps & {
  iconOnly?: boolean
}

const colorSchemes: { value: MantineColorScheme, label: string, icon: ReactNode }[] = [
  {
    value: 'light',
    label: 'ライト',
    icon: (
      <>
        <circle cx='12' cy='12' r='4' />
        <path d='M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41' />
      </>
    ),
  },
  {
    value: 'dark',
    label: 'ダーク',
    icon: <path d='M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z' />,
  },
  {
    value: 'auto',
    label: 'OS の設定に従う',
    icon: (
      <>
        <rect x='3' y='4' width='18' height='12' rx='2' />
        <path d='M8 20h8M12 16v4' />
      </>
    ),
  },
]

const ColorSchemeToggle = ({ iconOnly, ...props }: Props) => {
  const { colorScheme, setColorScheme } = useMantineColorScheme()
  const [mounted, setMounted] = useState(false)

  // useMounted だと更新の優先度が下がり、通信中の server action が終わるまで選択中の表示が出ない
  useIsomorphicEffect(() => setMounted(true), [])

  return (
    <SegmentedControl<MantineColorScheme | ''>
      {...props}
      aria-label='配色'
      bd='1px solid var(--mantine-color-default-border)'
      data={colorSchemes.map(({ value, label, icon }) => ({
        value,
        label: iconOnly
          ? (
              <Tooltip label={label}>
                <Center>
                  <Box component='svg' w={20} h={20} viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
                    {icon}
                  </Box>
                  <VisuallyHidden>{label}</VisuallyHidden>
                </Center>
              </Tooltip>
            )
          : label,
      }))}
      value={mounted ? colorScheme : ''}
      onChange={value => value && setColorScheme(value)}
    />
  )
}

export default ColorSchemeToggle
