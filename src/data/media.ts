import manifest from './media.json'

export interface Look { yaw: number; pitch: number }
export interface Hotspot extends Look { label: string; targetId?: string }
interface Media { id: string; title: string; version: number; file: string; sizeBytes: number; author: string; license: string; createdAt: string; status: string }
export interface Panorama extends Media { width: number; height: number; look: Look; hotspots: Hotspot[] }
export interface Model extends Media { scale: number; anchors: (Look & { id: string; label: string; position: { x: number; y: number; z: number } })[] }

export const panoramas: Panorama[] = manifest.panoramas
export const models: Model[] = manifest.models
