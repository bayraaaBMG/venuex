import type { Look } from '../data/media'
import type { LayoutId } from '../engine/types'

/** Зурах гадаргуу. Worker дотор OffscreenCanvas, эс бөгөөс ердийн canvas. Three.js-ийн тал DOM-д хүрэхгүй. */
export interface Surface {
  canvas: HTMLCanvasElement | OffscreenCanvas
  width: number
  height: number
  ratio: number
  reducedMotion: boolean
}

export type SceneView = 'seat' | 'overview'
export interface Projected { x: number; y: number; visible: boolean }
export type SceneEvent =
  | { type: 'ready' }
  | { type: 'lost' }
  | { type: 'pick'; code: string }
  | { type: 'progress'; ratio: number }
  | { type: 'hotspots'; points: Projected[] }

/** Аль ч үзүүлэгчид нийтлэг оролт. */
export interface SceneInput {
  resize(width: number, height: number): void
  setHidden(hidden: boolean): void
  drag(dx: number, dy: number): void
  pan(dx: number, dy: number): void
  zoom(factor: number): void
  /** Дэлгэцийн координат, −1…1. */
  tap(x: number, y: number): void
  turn(yaw: number, pitch?: number): void
  reset(): void
  dispose(): void
}

export interface BenchmarkResult {
  seats: number
  buildMs: number
  firstFrameMs: number
  /** Кадр тус бүрийн бүтэн хугацаа (GPU дуусахыг хүлээсэн). */
  frameMs: { median: number; p95: number }
  tapMs: number
  drawCalls: number
  triangles: number
  /** Суудал, хүн, шатны instance өгөгдөл. */
  gpuBytes: number
  gpu: string
}

export interface SeatApi extends SceneInput {
  setModel(layout: LayoutId, configuration: string): void
  setSeat(code: string): void
  setView(view: SceneView): void
  setPeopleVisible(visible: boolean): void
  snapshot(code: string, width: number, height: number): Promise<Blob>
  benchmark(seats: number, frames: number): Promise<BenchmarkResult>
}

export type Placement = Look & { position: { x: number; y: number; z: number } }
export interface MediaApi extends SceneInput {
  showPanorama(file: string, sizeBytes: number, look: Look, hotspots: Look[]): Promise<void>
  showModel(file: string, sizeBytes: number, scale: number, start: Placement): Promise<void>
  moveTo(anchor: Placement): void
}

export interface Scenes { seat: SeatApi; media: MediaApi }
export type SceneKind = keyof Scenes

export type ToWorker = { create: SceneKind; surface: Surface } | { id: number; method: string; args: unknown[] }
export type FromWorker = { event: SceneEvent } | { created: boolean } | { id: number; value?: unknown; error?: string }
