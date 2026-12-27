import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import multer from 'multer'

export const uploadsDir = path.resolve(process.cwd(), 'uploads')
fs.mkdirSync(uploadsDir, { recursive: true })

const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png'
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.png'
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`)
  },
})

export const imageUploadMiddleware = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!allowedMime.has(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, WEBP, or GIF images are allowed.'))
    }
    cb(null, true)
  },
})

export async function maybeUploadToCloudinary(localFilePath, mimeType) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  if (!cloudName || !apiKey || !apiSecret) return null

  const timestamp = Math.floor(Date.now() / 1000)
  const folder = 'chiyaghar'
  const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`
  const signature = crypto.createHash('sha1').update(signaturePayload).digest('hex')

  const buffer = fs.readFileSync(localFilePath)
  const form = new FormData()
  form.append('file', new Blob([buffer], { type: mimeType }))
  form.append('api_key', apiKey)
  form.append('timestamp', String(timestamp))
  form.append('folder', folder)
  form.append('signature', signature)

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  })
  if (!response.ok) {
    throw new Error('Cloudinary upload failed.')
  }
  const data = await response.json()
  try {
    fs.unlinkSync(localFilePath)
  } catch {
    // ignore cleanup failure
  }
  return data.secure_url
}
