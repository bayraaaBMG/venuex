import { expect, it } from 'vitest'
import { loadFavorites, toggleFavorite } from '../../src/features/favorites/store'

it('MVP 0.1-ийн тоон ID-г шинэ ID руу шилжүүлнэ', () => {
  localStorage.setItem('venuex-fav', '[1, 15, 999, "x"]')
  expect(loadFavorites()).toEqual(['aic-steppe-arena', 'rtsnk'])
})

it('шинэ жагсаалт хоосон ч хуучныг дахин сэргээхгүй', () => {
  localStorage.setItem('venuex-fav', '[1]')
  localStorage.setItem('venuex:favorites', '[]')
  expect(loadFavorites()).toEqual([])
})

it('эвдэрсэн, танихгүй өгөгдлийг үл тооно', () => {
  localStorage.setItem('venuex:favorites', '{oops')
  expect(loadFavorites()).toEqual([])
  localStorage.setItem('venuex:favorites', '["asa-arena", "asa-arena", "<script>", 5]')
  expect(loadFavorites()).toEqual(['asa-arena'])
})

it('нэмж, хасахад хадгална', () => {
  toggleFavorite('ug-arena')
  expect(loadFavorites()).toContain('ug-arena')
  toggleFavorite('ug-arena')
  expect(loadFavorites()).not.toContain('ug-arena')
})
