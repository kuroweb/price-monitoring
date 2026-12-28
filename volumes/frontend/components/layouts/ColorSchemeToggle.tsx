import { ActionIcon, type ActionIconProps, Box, useComputedColorScheme, useMantineColorScheme } from '@mantine/core'

const ColorSchemeToggle = (props: ActionIconProps) => {
  const { setColorScheme } = useMantineColorScheme()
  const colorScheme = useComputedColorScheme('light')

  return (
    <ActionIcon
      {...props}
      variant='default'
      size='lg'
      aria-label='ダークモードとライトモードを切り替える'
      onClick={() => setColorScheme(colorScheme === 'dark' ? 'light' : 'dark')}
    >
      <Box component='svg' darkHidden w={20} h={20} viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' aria-hidden='true'>
        <circle cx='12' cy='12' r='4' />
        <path d='M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41' />
      </Box>
      <Box component='svg' lightHidden w={20} h={20} viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinejoin='round' aria-hidden='true'>
        <path d='M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z' />
      </Box>
    </ActionIcon>
  )
}

export default ColorSchemeToggle
