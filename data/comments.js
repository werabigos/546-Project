import { ObjectId } from 'mongodb'
import { journeys, users } from '../config/mongoCollections.js'
import {
  validateString,
  validateObjectId,
  inputError,
  checkBetweenRange
} from '../utils/helpers.js'

const validateCommentText = comment => {
  validateString(comment, 'comment')
  const trimmed = comment.trim()
  checkBetweenRange(trimmed.length, 'comment', 1, 1000)
  return trimmed
}

/**
 * Add a comment to a journey.
 */
export const addComment = async (journeyId, userId, commentText) => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')
  const cleanUserId = validateObjectId(userId, 'userId')
  const cleanComment = validateCommentText(commentText)

  const usersCollection = await users()
  const user = await usersCollection.findOne(
    { _id: new ObjectId(cleanUserId) },
    { projection: { _id: 1, username: 1 } }
  )
  if (!user) {
    throw inputError('User not found')
  }

  const journeysCollection = await journeys()
  const newComment = {
    _id: new ObjectId(),
    userId: new ObjectId(cleanUserId),
    comment: cleanComment,
    createdOn: new Date()
  }

  const result = await journeysCollection.updateOne(
    { _id: new ObjectId(cleanJourneyId) },
    { $push: { comments: newComment } }
  )

  if (!result.acknowledged || result.matchedCount === 0) {
    throw inputError('Journey not found')
  }

  return {
    _id: newComment._id.toString(),
    userId: cleanUserId,
    username: user.username,
    comment: newComment.comment,
    createdOn: newComment.createdOn
  }
}

/**
 * Get all comments for a journey.
 */
export const getCommentsByJourneyId = async journeyId => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')

  const journeysCollection = await journeys()
  const journey = await journeysCollection.findOne(
    { _id: new ObjectId(cleanJourneyId) },
    { projection: { comments: 1 } }
  )

  if (!journey) {
    throw inputError('Journey not found')
  }

  const rawComments = journey.comments || []
  if (rawComments.length === 0) return []

  const uniqueUserIds = [...new Set(rawComments.map(c => c.userId.toString()))]
    .filter(id => ObjectId.isValid(id))
    .map(id => new ObjectId(id))

  const usersCollection = await users()
  const userDocs = await usersCollection
    .find({ _id: { $in: uniqueUserIds } })
    .project({ _id: 1, username: 1 })
    .toArray()

  const usernameMap = new Map(userDocs.map(u => [u._id.toString(), u.username]))

  return rawComments
    .map(c => ({
      _id: c._id.toString(),
      userId: c.userId.toString(),
      username: usernameMap.get(c.userId.toString()) || 'Unknown User',
      comment: c.comment,
      createdOn: c.createdOn || null
    }))
    .sort((a, b) => {
      if (!a.createdOn || !b.createdOn) return 0
      return new Date(a.createdOn) - new Date(b.createdOn)
    })
}

/**
 * Get a single comment by ID within a journey.
 */
export const getCommentById = async (journeyId, commentId) => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')
  const cleanCommentId = validateObjectId(commentId, 'commentId')

  const comments = await getCommentsByJourneyId(cleanJourneyId)
  const found = comments.find(c => c._id === cleanCommentId)
  if (!found) {
    throw inputError('Comment not found')
  }
  return found
}

/**
 * Update a comment's text (only allowed by the comment's author).
 */
export const updateComment = async (
  journeyId,
  commentId,
  requestingUserId,
  newCommentText
) => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')
  const cleanCommentId = validateObjectId(commentId, 'commentId')
  const cleanUserId = validateObjectId(requestingUserId, 'requestingUserId')
  const cleanComment = validateCommentText(newCommentText)

  const journeysCollection = await journeys()
  const journey = await journeysCollection.findOne({
    _id: new ObjectId(cleanJourneyId)
  })
  if (!journey) {
    throw inputError('Journey not found')
  }

  const targetComment = (journey.comments || []).find(
    c => c._id.toString() === cleanCommentId
  )
  if (!targetComment) {
    throw inputError('Comment not found')
  }

  if (targetComment.userId.toString() !== cleanUserId) {
    throw Object.assign(new Error('You can only edit your own comments'), {
      status: 403
    })
  }

  const result = await journeysCollection.updateOne(
    {
      _id: new ObjectId(cleanJourneyId),
      'comments._id': new ObjectId(cleanCommentId)
    },
    { $set: { 'comments.$.comment': cleanComment } }
  )

  if (!result.acknowledged || result.matchedCount === 0) {
    throw new Error('Could not update comment')
  }

  return await getCommentById(cleanJourneyId, cleanCommentId)
}

/**
 * Delete a comment (allowed by the comment author OR the journey owner).
 */
export const deleteComment = async (journeyId, commentId, requestingUserId) => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')
  const cleanCommentId = validateObjectId(commentId, 'commentId')
  const cleanUserId = validateObjectId(requestingUserId, 'requestingUserId')

  const journeysCollection = await journeys()
  const journey = await journeysCollection.findOne({
    _id: new ObjectId(cleanJourneyId)
  })
  if (!journey) {
    throw inputError('Journey not found')
  }

  const targetComment = (journey.comments || []).find(
    c => c._id.toString() === cleanCommentId
  )
  if (!targetComment) {
    throw inputError('Comment not found')
  }

  const isCommentAuthor = targetComment.userId.toString() === cleanUserId
  const isJourneyOwner = journey.userId.toString() === cleanUserId

  if (!isCommentAuthor && !isJourneyOwner) {
    throw Object.assign(
      new Error('You do not have permission to delete this comment'),
      { status: 403 }
    )
  }

  const result = await journeysCollection.updateOne(
    { _id: new ObjectId(cleanJourneyId) },
    { $pull: { comments: { _id: new ObjectId(cleanCommentId) } } }
  )

  if (!result.acknowledged || result.modifiedCount === 0) {
    throw new Error('Could not delete comment')
  }

  return { deleted: true, commentId: cleanCommentId }
}

export default {
  addComment,
  getCommentsByJourneyId,
  getCommentById,
  updateComment,
  deleteComment
}
