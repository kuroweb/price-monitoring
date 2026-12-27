import { NumberInput, TextInput } from '@mantine/core'

type Props = {
  required: string
  excluded: string
  minPrice: number | null
  maxPrice: number | null
  onRequiredChange: (value: string) => void
  onExcludedChange: (value: string) => void
  onPriceChange: (patch: { minPrice?: number | null; maxPrice?: number | null }) => void
}

const toPrice = (value: number | string) => (value === '' ? null : Number(value))

export default function ExtractionCriteriaFields({
  required,
  excluded,
  minPrice,
  maxPrice,
  onRequiredChange,
  onExcludedChange,
  onPriceChange,
}: Props) {
  return (
    <div className='grid gap-4'>
      <TextInput
        className='min-w-0'
        label='必須語'
        placeholder='例：iPad 64GB'
        value={required}
        onChange={(event) => onRequiredChange(event.currentTarget.value)}
      />
      <TextInput
        className='min-w-0'
        label='除外語'
        placeholder='例：ジャンク ケース'
        value={excluded}
        onChange={(event) => onExcludedChange(event.currentTarget.value)}
      />
      <div className='grid min-w-0 grid-cols-2 items-end gap-3'>
        <NumberInput
          className='min-w-0'
          label='最低価格（円）'
          min={0}
          allowNegative={false}
          allowDecimal={false}
          value={minPrice ?? ''}
          onChange={(value) => onPriceChange({ minPrice: toPrice(value) })}
        />
        <NumberInput
          className='min-w-0'
          label='最高価格（円）'
          min={0}
          allowNegative={false}
          allowDecimal={false}
          value={maxPrice ?? ''}
          onChange={(value) => onPriceChange({ maxPrice: toPrice(value) })}
        />
      </div>
    </div>
  )
}
