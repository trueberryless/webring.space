import { afterEach, beforeEach, vi } from 'vitest'
import { _setAirspace } from '~/composables/useAirspace'
import { _clearGroupAccounts, _setGroupBackend } from '~/utils/group-rings'
import { _setPrivateBackend } from '~/utils/private-rings'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => {
  _setAirspace(null)
  _setPrivateBackend(null)
  _setGroupBackend(null)
  _clearGroupAccounts()
  clearNuxtState()
  vi.unstubAllGlobals()
})
