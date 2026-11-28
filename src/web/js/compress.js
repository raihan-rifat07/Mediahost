function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('cannot decode image'))
    }
    img.src = url
  })
}

function toBlob(canvas, type, quality) {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality))
}

export function canCompress(file) {
  return file.type.startsWith('image/') && !/gif|svg/.test(file.type)
}

export async function compressToFit(file, limit) {
  const img = await loadImage(file)
  const target = limit * 0.92
  let scale = Math.min(1, Math.sqrt(target / file.size) * 1.4)
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.92, 0.82, 0.7, 0.55]) {
      const blob = await toBlob(canvas, 'image/webp', quality)
      if (blob && blob.size <= target) {
        const name = file.name.replace(/\.[^.]+$/, '') + '.webp'
        return new File([blob], name, { type: 'image/webp' })
      }
    }
    scale *= 0.75
  }
  throw new Error('image is too large to compress under the server limit')
}
