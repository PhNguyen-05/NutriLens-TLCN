import test from 'node:test'
import assert from 'node:assert/strict'

const memoryStorage = new Map()
globalThis.localStorage = {
  getItem: (key) => (memoryStorage.has(key) ? memoryStorage.get(key) : null),
  setItem: (key, value) => memoryStorage.set(key, String(value)),
  removeItem: (key) => memoryStorage.delete(key),
  clear: () => memoryStorage.clear(),
}

const {
  default: authReducer,
  loginThunk,
  googleLoginThunk,
  tokenRefreshed,
  logout,
  clearError,
  userUpdated,
} = await import('../src/store/slices/authSlice.js')

test('TC-FE-003 [Dương/Âm] authSlice xử lý pending, fulfilled, rejected và persist localStorage', () => {
  memoryStorage.clear()
  const initial = authReducer(undefined, { type: '@@INIT' })
  assert.equal(initial.loading, false)
  assert.equal(initial.user, null)

  const pendingState = authReducer(initial, loginThunk.pending('req-1', { email: 'a@b.c' }))
  assert.equal(pendingState.loading, true)
  assert.equal(pendingState.error, null)

  const user = { id: 'u1', fullName: 'Nguyễn Văn A', role: 'user' }
  const fulfilledState = authReducer(
    pendingState,
    loginThunk.fulfilled({ user, accessToken: 'acc-1', refreshToken: 'ref-1' }, 'req-1', {})
  )
  assert.equal(fulfilledState.loading, false)
  assert.deepEqual(fulfilledState.user, user)
  assert.equal(fulfilledState.accessToken, 'acc-1')
  assert.equal(memoryStorage.get('nutrilens_access_token'), 'acc-1')

  const rejectedState = authReducer(
    fulfilledState,
    loginThunk.rejected(new Error('fail'), 'req-2', {}, 'Sai email hoặc mật khẩu')
  )
  assert.equal(rejectedState.loading, false)
  assert.equal(rejectedState.error, 'Sai email hoặc mật khẩu')

  const clearedState = authReducer(rejectedState, clearError())
  assert.equal(clearedState.error, null)
})

test('TC-FE-003 [Biên] authSlice xử lý tokenRefreshed, userUpdated, Google disclaimer và logout', () => {
  memoryStorage.clear()
  const loggedIn = authReducer(
    undefined,
    loginThunk.fulfilled(
      { user: { id: 'u2', fullName: 'User B', role: 'user' }, accessToken: 'old-acc', refreshToken: 'old-ref' },
      'req-1',
      {}
    )
  )

  const refreshed = authReducer(
    loggedIn,
    tokenRefreshed({ accessToken: 'new-acc', refreshToken: 'new-ref' })
  )
  assert.equal(refreshed.accessToken, 'new-acc')
  assert.equal(refreshed.refreshToken, 'new-ref')

  const updated = authReducer(refreshed, userUpdated({ fullName: 'User B Mới' }))
  assert.equal(updated.user.fullName, 'User B Mới')
  assert.match(memoryStorage.get('nutrilens_user'), /User B Mới/)

  const disclaimerPending = authReducer(
    { user: null, accessToken: null, refreshToken: null, loading: true, error: null },
    googleLoginThunk.fulfilled({ requiresHealthDisclaimer: true, email: 'g@example.com' }, 'req-g', {})
  )
  assert.equal(disclaimerPending.loading, false)
  assert.equal(disclaimerPending.user, null)

  const loggedOut = authReducer(updated, logout())
  assert.equal(loggedOut.user, null)
  assert.equal(loggedOut.accessToken, null)
  assert.equal(memoryStorage.get('nutrilens_access_token'), undefined)
})
