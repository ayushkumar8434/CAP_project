import { createContext, useContext } from 'react'

export const WishlistContext = createContext({
  ids: [],
  isSaved: () => false,
  toggle: () => {},
  save: () => Promise.resolve(false),
  refreshSession: () => {},
})

export const useWishlist = () => useContext(WishlistContext)
