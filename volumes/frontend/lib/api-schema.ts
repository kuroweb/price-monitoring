import type { components } from '@/types/api-schema'

import type { CamelCaseKeys } from 'camelcase-keys'

// lib/http-client がキーを snake_case と camelCase の間で変換するため、OpenAPI の型も camelCase にする
export type ApiSchema<Name extends keyof components['schemas']> = CamelCaseKeys<
  components['schemas'][Name],
  true
>
