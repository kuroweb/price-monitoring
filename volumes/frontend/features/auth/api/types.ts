export type CurrentUser = {
  name: string
  email: string
}

export type CurrentUserResponse = {
  currentUser: CurrentUser | null
}

export type CsrfTokenResponse = {
  csrfToken: string
}

export type LogoutResponse = {
  logoutUrl: string
}
