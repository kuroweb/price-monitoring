'use client'

import { Badge, Checkbox, createTheme, type CSSVariablesResolver, Input, Modal, Paper } from '@mantine/core'

import classes from './theme.module.css'

export const theme = createTheme({
  white: '#fdfcfb',
  black: '#1c1f25',
  colors: {
    gray: [
      '#faf9f5',
      '#f5f3f0',
      '#e9e8e4',
      '#dfdeda',
      '#cccac7',
      '#898c92',
      '#606369',
      '#4a4d53',
      '#303338',
      '#1c1f24',
    ],
    dark: [
      '#e1e5ea',
      '#c7cbd0',
      '#a8abb0',
      '#83868b',
      '#31363d',
      '#272c32',
      '#1e2228',
      '#15181f',
      '#0e1218',
      '#080b11',
    ],
  },
  primaryShade: 8,
  autoContrast: true,
  luminanceThreshold: 0.2,
  breakpoints: {
    xs: '36em',
    sm: '40em',
    md: '48em',
    lg: '64em',
    xl: '80em',
  },
  components: {
    Badge: Badge.extend({
      styles: { root: { textTransform: 'none' } },
    }),
    Checkbox: Checkbox.extend({
      classNames: { input: classes.checkbox },
    }),
    Input: Input.extend({
      classNames: { wrapper: classes.inputWrapper },
    }),
    Modal: Modal.extend({
      classNames: { header: classes.surface },
    }),
    Paper: Paper.extend({
      classNames: { root: classes.surface },
    }),
  },
})

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--mantine-color-body': 'var(--mantine-color-gray-1)',
    '--surface-color': 'var(--mantine-color-white)',
    '--mantine-color-error': 'var(--mantine-color-red-9)',
    '--mantine-color-red-text': 'var(--mantine-color-red-9)',
    '--mantine-color-placeholder': 'var(--mantine-color-gray-6)',
    '--input-border-color': 'var(--mantine-color-gray-5)',
    '--thumbnail-placeholder-color': 'var(--mantine-color-gray-2)',
    '--sold-badge-color': 'var(--mantine-color-gray-8)',
  },
  dark: {
    '--surface-color': 'var(--mantine-color-body)',
    '--mantine-color-error': 'var(--mantine-color-red-5)',
    '--mantine-color-placeholder': 'var(--mantine-color-dark-2)',
    '--input-border-color': 'var(--mantine-color-dark-3)',
    '--thumbnail-placeholder-color': 'var(--mantine-color-dark-5)',
    '--sold-badge-color': 'var(--mantine-color-gray-6)',
  },
})
