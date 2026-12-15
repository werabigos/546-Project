import { Router } from 'express'
import commentsData from '../data/comments.js'
import { validateObjectId, validateString } from '../utils/helpers.js'
import { requireAuthentication } from '../middleware.js';

const router = Router({ mergeParams: true })
router.use(requireAuthentication);

const wantsJson = req =>
  req.xhr ||
  req.is('application/json') ||
  Boolean(req.headers.accept && req.headers.accept.includes('application/json'))

const getErrorStatus = err => {
  if (err?.status) return err.status
  if (err?.isInputError) {
    if (/not found/i.test(err.message)) return 404
    return 400
  }
  return 500
}

// GET /journeys/:journeyId/comments
router
  .route('/')
  .get(async (req, res) => {
    let journeyId
    try {
      journeyId = validateObjectId(req.params.journeyId, 'journeyId')
    } catch (e) {
      return res.status(400).json({ error: e.message })
    }

    try {
      const comments = await commentsData.getCommentsByJourneyId(journeyId)
      return res.status(200).json(comments)
    } catch (e) {
      const status = getErrorStatus(e)
      return res.status(status).json({
        error: status === 500 ? 'Internal server error' : e.message
      })
    }
  })
  // POST /journeys/:journeyId/comments
  .post(async (req, res) => {
    let journeyId
    let commentText

    try {
      journeyId = validateObjectId(req.params.journeyId, 'journeyId')
      validateString(req.body?.comment, 'comment')
      commentText = req.body.comment.trim()
    } catch (e) {
      if (wantsJson(req)) {
        return res.status(400).json({ error: e.message })
      }
      return res.status(400).render('error', {
        title: 'Error',
        num: '400',
        error: e.message,
        isAuthenticated: true
      })
    }

    try {
      const newComment = await commentsData.addComment(
        journeyId,
        req.session.user._id,
        commentText
      )

      if (wantsJson(req)) {
        return res.status(201).json(newComment)
      }
      return res.redirect(`/journeys/${journeyId}`)
    } catch (e) {
      const status = getErrorStatus(e)
      const message = status === 500 ? 'Internal server error' : e.message
      if (wantsJson(req)) {
        return res.status(status).json({ error: message })
      }
      return res.status(status).render('error', {
        title: 'Error',
        num: String(status),
        error: message,
        isAuthenticated: true
      })
    }
  })

// PATCH & DELETE /journeys/:journeyId/comments/:commentId
router
  .route('/:commentId')
  .patch(async (req, res) => {
    let journeyId
    let commentId
    let commentText

    try {
      journeyId = validateObjectId(req.params.journeyId, 'journeyId')
      commentId = validateObjectId(req.params.commentId, 'commentId')
      validateString(req.body?.comment, 'comment')
      commentText = req.body.comment.trim()
    } catch (e) {
      return res.status(400).json({ error: e.message })
    }

    try {
      const updated = await commentsData.updateComment(
        journeyId,
        commentId,
        req.session.user._id,
        commentText
      )
      return res.status(200).json(updated)
    } catch (e) {
      const status = getErrorStatus(e)
      return res.status(status).json({
        error: status === 500 ? 'Internal server error' : e.message
      })
    }
  })
  .delete(async (req, res) => {
    let journeyId
    let commentId

    try {
      journeyId = validateObjectId(req.params.journeyId, 'journeyId')
      commentId = validateObjectId(req.params.commentId, 'commentId')
    } catch (e) {
      return res.status(400).json({ error: e.message })
    }

    try {
      const result = await commentsData.deleteComment(
        journeyId,
        commentId,
        req.session.user._id
      )
      return res.status(200).json(result)
    } catch (e) {
      const status = getErrorStatus(e)
      return res.status(status).json({
        error: status === 500 ? 'Internal server error' : e.message
      })
    }
  })

export default router
