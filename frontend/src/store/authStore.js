import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { adminLogin } from '../lib/api'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const useAuthStore = create(persist((set) => ({
  isAuthenticated: false,
  user: null,
  login: async (username, password) => {
    if (USE_MOCK) {
      if (username === 'admin' && password === 'admin123') {
        set({ isAuthenticated: true, user: { username, role: 'owner', displayName: 'Owner' } })
        return true
      }
      return false
    }
    try {
      const result = await adminLogin({ username, password })
      sessionStorage.setItem('chiya_admin_token', result.token)
      set({ isAuthenticated: true, user: result.user })
      return true
    } catch {
      return false
    }
  },
  logout: () => {
    sessionStorage.removeItem('chiya_admin_token')
    set({ isAuthenticated: false, user: null })
  }
}), {
  name: 'chiya_admin_session',
  storage: createJSONStorage(() => sessionStorage),
  partialize: ({ isAuthenticated, user }) => ({ isAuthenticated, user }),
  merge: (persistedState, currentState) => ({
    ...currentState,
    ...persistedState,
    isAuthenticated: USE_MOCK
      ? Boolean(persistedState?.isAuthenticated)
      : Boolean(sessionStorage.getItem('chiya_admin_token')),
  }),
}))

export default useAuthStore
