import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const useLangStore = create(persist((set) => ({
  lang: 'en',
  setLang: (lang) => set({ lang }),
  toggleLang: () => set((state) => ({ lang: state.lang === 'en' ? 'ne' : 'en' })),
}), {
  name: 'chiya-lang-storage',
}))

export default useLangStore
