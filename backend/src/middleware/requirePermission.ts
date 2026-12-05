import type { NextFunction, Request, Response } from 'express'
import { hasPermission, type Permission } from '../services/permissionService'

export function requirePermission(permission: Permission) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.authUserId) {
      res.status(401).json({ error: 'Za nadaljevanje se prijavi.' })
      return
    }
    try {
      if (!(await hasPermission(req.authUserId, permission))) {
        res.status(403).json({ error: 'Za to dejanje nimaš ustreznih pravic.' })
        return
      }
      next()
    } catch (error) {
      console.error('Napaka pri preverjanju dovoljenja:', error)
      res.status(500).json({ error: 'Pravic uporabnika ni bilo mogoče preveriti.' })
    }
  }
}
