import { useEffect } from 'react'

// Sets the browser tab title for a page, for example "Your orders · PocketPhone".
export function usePageTitle(title) {
  useEffect(() => {
    const previous = document.title
    document.title = title ? `${title} · PocketPhone` : 'PocketPhone: sell your old phone, buy a better one'
    return () => {
      document.title = previous
    }
  }, [title])
}
