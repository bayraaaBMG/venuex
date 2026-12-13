/** Татсан 3D загвар, 360 зургийг үзүүлэхийн өмнөх шалгалт. Хөтөч, тест хоёулаа ашиглана. */
export const MAX_MEDIA_BYTES = 25_000_000

export class MediaError extends Error {}

/** GLB 2.0-ын толгой: magic, хувилбар, нийт урт. */
export function checkGlb(bytes: ArrayBuffer): void {
  const view = new DataView(bytes)
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) throw new MediaError('GLB файл биш')
  if (view.getUint32(4, true) !== 2) throw new MediaError('Зөвхөн GLB 2.0 дэмжинэ')
  if (view.getUint32(8, true) !== bytes.byteLength) throw new MediaError('GLB файл дутуу татагдсан')
}

export function checkPanorama({ width, height }: { width: number; height: number }): void {
  if (width !== height * 2) throw new MediaError('360 зураг 2:1 харьцаатай байх ёстой')
}

/** Явцыг мэдээлж татна. Бүртгэсэн хэмжээнээс зөрвөл файл солигдсон эсвэл тасарсан гэж үзнэ. */
export async function download(file: string, sizeBytes: number, onProgress: (ratio: number) => void, signal: AbortSignal): Promise<ArrayBuffer> {
  const response = await fetch(file, { signal })
  if (!response.ok || !response.body) throw new MediaError(`Файл олдсонгүй (${response.status})`)
  const out = new Uint8Array(sizeBytes)
  let at = 0
  for (const reader = response.body.getReader(); ; ) {
    const { done, value } = await reader.read()
    if (done) break
    if (at + value.length > sizeBytes) throw new MediaError('Файлын хэмжээ бүртгэлтэй таарахгүй байна')
    out.set(value, at)
    at += value.length
    onProgress(at / sizeBytes)
  }
  if (at !== sizeBytes) throw new MediaError('Файлын хэмжээ бүртгэлтэй таарахгүй байна')
  return out.buffer
}
