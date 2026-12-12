import { useSyncExternalStore } from 'react'
import { getVenue, venues } from '../../data/venues'

const KEY = 'venuex:favorites'
const LEGACY_KEY = 'venuex-fav' // MVP 0.1: тоон ID-ийн массив

function parse(key: string): unknown[] | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return Array.isArray(value) ? value : null
  } catch {
    return null
  }
}

/** Хадгалсан утгыг шалгаж уншина; шинэ түлхүүр байхгүй бол MVP 0.1-ийн жагсаалтыг шилжүүлнэ. */
export function loadFavorites(): string[] {
  const current = parse(KEY)
  if (current) return [...new Set(current.filter((id): id is string => typeof id === 'string' && !!getVenue(id)))]
  const legacy = parse(LEGACY_KEY) ?? []
  return venues.filter((v) => v.legacyId !== undefined && legacy.includes(v.legacyId)).map((v) => v.id)
}

let favorites = loadFavorites()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function toggleFavorite(id: string) {
  favorites = favorites.includes(id) ? favorites.filter((f) => f !== id) : [...favorites, id]
  try {
    localStorage.setItem(KEY, JSON.stringify(favorites))
  } catch {
    // Хувийн горимд хадгалалт хаалттай байж болно: энэ удаагийн ашиглалтад санах ойд үлдэнэ.
  }
  emit()
}

const onStorage = (e: StorageEvent) => {
  if (e.key !== KEY && e.key !== null) return
  favorites = loadFavorites()
  emit()
}

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) window.removeEventListener('storage', onStorage)
  }
}

export const useFavorites = () => useSyncExternalStore(subscribe, () => favorites)
