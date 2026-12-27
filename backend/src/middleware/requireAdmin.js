import jwt from 'jsonwebtoken'

export default function requireAdmin(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '')
  if (!token) return res.status(401).json({ message: 'Admin login required' })
  try {
    req.admin = jwt.verify(token, process.env.JWT_SECRET)
    return next()
  } catch {
    return res.status(401).json({ message: 'Session expired. Please log in again.' })
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    const role = req.admin?.role || 'owner'
    if (!roles.includes(role)) {
      return res.status(403).json({ message: 'You do not have permission for this action.' })
    }
    return next()
  }
}
