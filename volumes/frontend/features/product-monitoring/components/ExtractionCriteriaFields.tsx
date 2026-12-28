import { NumberInput, SimpleGrid, Stack, TextInput } from '@mantine/core'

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
    <Stack gap='md'>
      <TextInput
        label='必須語'
        placeholder='例：iPad 64GB'
        value={required}
        onChange={(event) => onRequiredChange(event.currentTarget.value)}
      />
      <TextInput
        label='除外語'
        placeholder='例：ジャンク ケース'
        value={excluded}
        onChange={(event) => onExcludedChange(event.currentTarget.value)}
      />
      <SimpleGrid cols={2} spacing='sm' style={{ alignItems: 'end' }}>
        <NumberInput
          label='最低価格（円）'
          thousandSeparator
          hideControls
          min={0}
          allowNegative={false}
          allowDecimal={false}
          value={minPrice ?? ''}
          onChange={(value) => onPriceChange({ minPrice: toPrice(value) })}
        />
        <NumberInput
          label='最高価格（円）'
          thousandSeparator
          hideControls
          min={0}
          allowNegative={false}
          allowDecimal={false}
          value={maxPrice ?? ''}
          onChange={(value) => onPriceChange({ maxPrice: toPrice(value) })}
        />
      </SimpleGrid>
    </Stack>
  )
}
