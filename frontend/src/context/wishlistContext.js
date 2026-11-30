import { createContext, useContext } from 'react'

export const WishlistContext = createContext({
  ids: [],
  isSaved: () => false,
  toggle: () => {},
  refreshSession: () => {},
})

export const useWishlist = () => useContext(WishlistContext)
