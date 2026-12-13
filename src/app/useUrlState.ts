import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

type Changes = Record<string, string | null>

/**
 * URL-ийн параметрт хадгалагддаг хуудасны төлөв.
 *
 * useSearchParams-ийг шууд ашиглавал (1) дараалсан хоёр өөрчлөлтийн эхнийх нь алдагдана,
 * (2) URL хойшлогдож зурагддаг тул хайлтын талбарт бичиж буй текст, курсор эвдэрнэ.
 * Иймд өөрчлөлтийг шууд харуулж, URL гүйцэж ирэхэд түүн рүү буцна.
 */
export function useUrlState() {
  const [url, setUrl] = useSearchParams()
  const [draft, setDraft] = useState<URLSearchParams | null>(null)
  const latest = useRef(url)
  /** URL руу илгээсэн ч хараахан зурагдаагүй утгууд. */
  const pending = useRef<string[]>([])

  useEffect(() => {
    const index = pending.current.indexOf(url.toString())
    // Олдоогүй бол Back товч, холбоос зэрэг гаднаас ирсэн өөрчлөлт: URL давуу.
    pending.current = index < 0 ? [] : pending.current.slice(index + 1)
    if (pending.current.length) return
    latest.current = url
    setDraft(null)
  }, [url])

  const update = useCallback(
    (changes: Changes) => {
      const next = new URLSearchParams(latest.current)
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      if (next.toString() === latest.current.toString()) return
      latest.current = next
      pending.current.push(next.toString())
      setDraft(next)
      setUrl(next, { replace: true, preventScrollReset: true })
    },
    [setUrl],
  )

  return [draft ?? url, update] as const
}
