import { afterEach, beforeEach, vi } from 'vitest'
import { _setAirspace } from '~/composables/useAirspace'
import { _setPrivateBackend } from '~/utils/private-rings'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => {
  _setAirspace(null)
  _setPrivateBackend(null)
  clearNuxtState()
  vi.unstubAllGlobals()
})
