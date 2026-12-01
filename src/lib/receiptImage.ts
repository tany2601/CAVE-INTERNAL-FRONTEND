/** The longest side of an uploaded bill picture, in pixels. Big enough to read the print, small enough to upload fast. */
const MAX_SIDE = 1600
/** Pictures at or under this size are sent as they are. */
const KEEP_AS_IS = 1.2 * 1024 * 1024
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024

/**
 * Makes a phone photo ready to upload: a JPEG (or PNG / WebP kept as is when small) of at most 1600 px. Phone
 * cameras produce 4-12 MB photos, which the server would refuse and a shop's mobile data would crawl through.
 * Throws a sentence for the screen when the file is not a picture or is still too big.
 */
export async function prepareReceipt(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose a photo or picture of the bill.")
  const ok = ["image/jpeg", "image/png", "image/webp"].includes(file.type)
  if (ok && file.size <= KEEP_AS_IS) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const ctx = canvas.getContext("2d")
    if (!ctx) throw new Error("no canvas")
    ctx.fillStyle = "#fff" // a transparent PNG would turn black as a JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82))
    if (!blob) throw new Error("no blob")
    return new File([blob], "bill.jpg", { type: "image/jpeg" })
  } catch {
    if (ok && file.size <= MAX_RECEIPT_BYTES) return file
    throw new Error("That picture could not be read. Please take the photo again, or choose a JPG or PNG.")
  }
}
