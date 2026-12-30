import type { ApiSchema } from '@/lib/api-schema'

export type CurrentUser = ApiSchema<'Auth.CurrentUser'>

export type CurrentUserResponse = ApiSchema<'Auth.CurrentUserResponse'>

export type CsrfTokenResponse = ApiSchema<'Auth.CsrfTokenResponse'>

export type LogoutResponse = ApiSchema<'Auth.LogoutResponse'>
