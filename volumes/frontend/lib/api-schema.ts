import type { components, operations } from '@/types/api-schema'

import type { CamelCaseKeys } from 'camelcase-keys'

type CamelCaseObject<T> = T extends Record<string, unknown> ? CamelCaseKeys<T, true> : T

// lib/http-client がキーを snake_case と camelCase の間で変換するため、OpenAPI の型も camelCase にする
export type ApiSchema<Name extends keyof components['schemas']> = CamelCaseObject<
  components['schemas'][Name]
>

export type ApiQuery<OperationId extends keyof operations> = CamelCaseObject<
  NonNullable<operations[OperationId]['parameters']['query']>
>
