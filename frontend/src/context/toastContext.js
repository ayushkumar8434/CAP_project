import { createContext, useContext } from 'react'

export const ToastContext = createContext({
  toast: () => {},
  confirm: () => Promise.resolve(false),
})

export const useToast = () => useContext(ToastContext)
