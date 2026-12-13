import { Router } from 'express'
import commentsData from '../data/comments.js'
import { validateObjectId, validateString } from '../utils/helpers.js'

const router = Router()

const wantsJson = req =>
  req.is('application/json') ||
  req.get('Accept')?.includes('application/json') ||
  req.xhr

const requireAuthApi = (req, res, next) => {
  if (!req.session?.user) {
    if (wantsJson(req)) {
      return res
        .status(401)
        .json({ error: 'You must be signed in to perform this action' })
    }
    return res.redirect('/signin')
  }
  return next()
}

const getErrorStatus = err => {
  if (err?.status) return err.status
  if (err?.isInputError) {
    if (/not found/i.test(err.message)) return 404
    return 400
  }
  return 500
}

// Fetch all comments for a journey
router.route('/:journeyId').get(async (req, res) => {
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

// Add a new comment to a journey
router.route('/:journeyId').post(requireAuthApi, async (req, res) => {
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

// Edit a comment (author only)
router
  .route('/:journeyId/:commentId')
  .patch(requireAuthApi, async (req, res) => {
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
  // Delete a comment (author or journey owner)
  .delete(requireAuthApi, async (req, res) => {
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
