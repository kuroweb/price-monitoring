'use client'

import type { ReactNode } from 'react'

import { Button } from '@mantine/core'
import Link from 'next/link'

type Props = {
  href: string
  children: ReactNode
}

const LinkButton = ({ href, children }: Props) => (
  <Button component={Link} href={href}>{children}</Button>
)

export default LinkButton
