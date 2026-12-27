import { Button } from '@mantine/core'

type Props = {
  label: string
  page: number
  hasMore: boolean
  disabled?: boolean
  onChange: (page: number) => void
}

export default function ResultPagination({ label, page, hasMore, disabled, onChange }: Props) {
  if (page === 1 && !hasMore) return null

  const pageNumbers = [page - 1, page, page + 1].filter(
    (number) => number >= 1 && (number <= page || hasMore),
  )

  return (
    <nav aria-label={label}>
      <Button.Group>
        {page > 1 && (
          <Button variant='default' disabled={disabled} onClick={() => onChange(page - 1)}>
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
              if (number !== page) onChange(number)
            }}
          >
            {number}
          </Button>
        ))}
        {hasMore && (
          <Button variant='default' disabled={disabled} onClick={() => onChange(page + 1)}>
            次へ
          </Button>
        )}
      </Button.Group>
    </nav>
  )
}
