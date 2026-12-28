import { NumberInput, SimpleGrid, TextInput } from '@mantine/core'

import { toPrice } from '@/features/product-monitoring/lib/price'

type Props = {
  required: string
  excluded: string
  minPrice: number | null
  maxPrice: number | null
  onRequiredChange: (value: string) => void
  onExcludedChange: (value: string) => void
  onPriceChange: (patch: { minPrice?: number | null; maxPrice?: number | null }) => void
}

export default function RetentionCriteriaFields({
  required,
  excluded,
  minPrice,
  maxPrice,
  onRequiredChange,
  onExcludedChange,
  onPriceChange,
}: Props) {
  return (
    <>
      <TextInput
        label='必須語（すべて含む・スペース区切り）'
        placeholder='例：iPad 64GB'
        value={required}
        onChange={(event) => onRequiredChange(event.target.value)}
      />
      <TextInput
        label='除外語（いずれかを含む・スペース区切り）'
        placeholder='例：ジャンク ケース'
        value={excluded}
        onChange={(event) => onExcludedChange(event.target.value)}
      />
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
        <NumberInput
          label='最低価格（円）'
          thousandSeparator
          hideControls
          min={0}
          allowDecimal={false}
          step={1}
          value={minPrice ?? ''}
          onChange={(value) => onPriceChange({ minPrice: toPrice(value) })}
        />
        <NumberInput
          label='最高価格（円）'
          thousandSeparator
          hideControls
          min={0}
          allowDecimal={false}
          step={1}
          value={maxPrice ?? ''}
          onChange={(value) => onPriceChange({ maxPrice: toPrice(value) })}
        />
      </SimpleGrid>
    </>
  )
}
