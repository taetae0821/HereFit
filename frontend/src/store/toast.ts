import { create } from 'zustand'

interface Toast { id: number; text: string; tone: 'info' | 'error'; link?: { to: string; label: string } }
export const useToasts = create<{ list: Toast[]; show: (text: string, opt?: Partial<Omit<Toast, 'id' | 'text'>>) => void; close: (id: number) => void }>((set, get) => ({
  list: [],
  show(text, opt) {
    const id = Date.now() + Math.random()
    set({ list: [...get().list.slice(-2), { id, text, tone: 'info', ...opt }] })
    setTimeout(() => get().close(id), opt?.tone === 'error' ? 6000 : 3800)
  },
  close: (id) => set({ list: get().list.filter((t) => t.id !== id) }),
}))
export const toast = (text: string, opt?: Partial<Omit<Toast, 'id' | 'text'>>) => useToasts.getState().show(text, opt)
