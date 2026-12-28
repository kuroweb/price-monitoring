import { useEffect, useRef } from 'react'

import { Button } from '@mantine/core'

import classes from './ResultPagination.module.css'

type Props = {
  label: string
  page: number
  hasMore: boolean
  disabled?: boolean
  onChange: (page: number) => void
}

export default function ResultPagination({ label, page, hasMore, disabled, onChange }: Props) {
  const navRef = useRef<HTMLElement>(null)
  const pressedRef = useRef(false)

  useEffect(() => {
    if (!pressedRef.current) return
    pressedRef.current = false

    const list = navRef.current?.previousElementSibling
    if (!list) return
    const hiddenHeight = parseFloat(getComputedStyle(list).scrollMarginTop)
    if (list.getBoundingClientRect().top < hiddenHeight) list.scrollIntoView()
  }, [page])

  if (page === 1 && !hasMore) return null

  const move = (nextPage: number) => {
    pressedRef.current = true
    onChange(nextPage)
  }

  const pageNumbers = [page - 1, page, page + 1].filter(
    (number) => number >= 1 && (number <= page || hasMore),
  )

  return (
    <nav ref={navRef} className={classes.pagination} aria-label={label}>
      <Button.Group>
        {page > 1 && (
          <Button variant='default' disabled={disabled} onClick={() => move(page - 1)}>
            前へ
          </Button>
        )}
        {pageNumbers.map((number) => (
          <Button
            key={number}
            variant={number === page ? 'filled' : 'default'}
            aria-label={`${number}ページ`}
            aria-current={number === page ? 'page' : undefined}
            disabled={disabled}
            onClick={() => {
              if (number !== page) move(number)
            }}
          >
            {number}
          </Button>
        ))}
        {hasMore && (
          <Button variant='default' disabled={disabled} onClick={() => move(page + 1)}>
            次へ
          </Button>
        )}
      </Button.Group>
    </nav>
  )
}
