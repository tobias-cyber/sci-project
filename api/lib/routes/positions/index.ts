import express from 'express'
import { requireApiKey } from '../api-key.js'
import Position from '../../db/models/Position.js'

const router = express.Router()

router.post('/:id', requireApiKey, async (req, res) => {
  const { id } = req.params
  const position = req.body

  await Position.save(
    {
      ...position,
    },
    id
  )
  res.sendStatus(200)
})

export default router
