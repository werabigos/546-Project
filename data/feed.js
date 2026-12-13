import { ObjectId } from 'mongodb'
import { journeys, users } from '../config/mongoCollections.js'
import { validateObjectId, inputError } from '../utils/helpers.js'

/**
 * Helper to get journey's preview cover image from its mapPoints.
 */
const getJourneyCoverImage = journey => {
  for (const mp of journey.mapPoints || []) {
    if (mp.coverPhoto && Array.isArray(mp.photos)) {
      const cover = mp.photos.find(
        p => p._id.toString() === mp.coverPhoto.toString()
      )
      if (cover?.imageURL) return cover.imageURL
    }
    if (Array.isArray(mp.photos) && mp.photos.length > 0) {
      return mp.photos[0].imageURL
    }
  }
  return null
}

/**
 * Helper to enrich journey documents with author username, counts, cover image, and like state.
 */
const enrichJourneys = async (journeyDocs, likedJourneySet = new Set()) => {
  if (!journeyDocs.length) return []

  const authorIds = [...new Set(journeyDocs.map(j => j.userId.toString()))]
    .filter(id => ObjectId.isValid(id))
    .map(id => new ObjectId(id))

  const usersCollection = await users()
  const authorDocs = await usersCollection
    .find({ _id: { $in: authorIds } })
    .project({ _id: 1, username: 1 })
    .toArray()

  const authorMap = new Map(authorDocs.map(u => [u._id.toString(), u.username]))

  return journeyDocs.map(j => {
    const idStr = j._id.toString()
    return {
      ...j,
      _id: idStr,
      userId: j.userId.toString(),
      authorUsername: authorMap.get(j.userId.toString()) || 'Unknown User',
      coverImage: getJourneyCoverImage(j),
      mapPointsCount: (j.mapPoints || []).length,
      commentsCount: (j.comments || []).length,
      isLiked: likedJourneySet.has(idStr)
    }
  })
}

const parsePagination = ({ limit = 20, skip = 0 } = {}) => {
  const cleanLimit = Number(limit)
  const cleanSkip = Number(skip)
  if (!Number.isInteger(cleanLimit) || cleanLimit < 1 || cleanLimit > 100) {
    throw inputError('limit must be an integer between 1 and 100')
  }
  if (!Number.isInteger(cleanSkip) || cleanSkip < 0) {
    throw inputError('skip must be a non-negative integer')
  }
  return { limit: cleanLimit, skip: cleanSkip }
}

/**
 * Returns string IDs of mutual followers (friends) for a user.
 */
export const getMutualFollowerIds = async userId => {
  const cleanUserId = validateObjectId(userId, 'userId')
  const usersCollection = await users()
  const user = await usersCollection.findOne({ _id: new ObjectId(cleanUserId) })
  if (!user) {
    throw inputError('User not found')
  }

  const followersSet = new Set((user.followers || []).map(id => id.toString()))
  return (user.following || [])
    .map(id => id.toString())
    .filter(id => followersSet.has(id) && ObjectId.isValid(id))
}

/**
 * Home page recommended feed:
 * Journeys by users the current user does NOT follow, ranked by likesCount
 * accumulated within given time window (`days`).
 * Works for both logged-in users and guests (currentUserId = null).
 */
export const getRecommendedFeed = async (
  currentUserId = null,
  { days = 30, limit = 20, skip = 0 } = {}
) => {
  const pagination = parsePagination({ limit, skip })
  const cleanDays = Number(days)
  if (days !== null && (!Number.isFinite(cleanDays) || cleanDays <= 0)) {
    throw inputError('days must be a positive number or null')
  }

  const filter = {}
  let likedSet = new Set()

  if (currentUserId) {
    const cleanUserId = validateObjectId(currentUserId, 'currentUserId')
    const usersCollection = await users()
    const currentUser = await usersCollection.findOne({
      _id: new ObjectId(cleanUserId)
    })
    if (!currentUser) {
      throw inputError('Current user not found')
    }

    const excludedIds = [
      cleanUserId,
      ...(currentUser.following || []).map(id => id.toString())
    ]
      .filter(id => ObjectId.isValid(id))
      .map(id => new ObjectId(id))

    filter.userId = { $nin: excludedIds }
    likedSet = new Set(
      (currentUser.likedJourneys || []).map(id => id.toString())
    )
  }

  if (days !== null) {
    const cutoff = new Date(Date.now() - cleanDays * 24 * 60 * 60 * 1000)
    filter.createdOn = { $gte: cutoff }
  }

  const journeysCollection = await journeys()
  const docs = await journeysCollection
    .find(filter)
    .sort({ likesCount: -1, createdOn: -1 })
    .skip(pagination.skip)
    .limit(pagination.limit)
    .toArray()

  return await enrichJourneys(docs, likedSet)
}

/**
 * Friends activity feed:
 * Journeys created by mutual followers, sorted most recent first.
 */
export const getFriendsFeed = async (
  currentUserId,
  { limit = 20, skip = 0 } = {}
) => {
  const cleanUserId = validateObjectId(currentUserId, 'currentUserId')
  const pagination = parsePagination({ limit, skip })

  const usersCollection = await users()
  const currentUser = await usersCollection.findOne({
    _id: new ObjectId(cleanUserId)
  })
  if (!currentUser) {
    throw inputError('Current user not found')
  }

  const mutualIds = await getMutualFollowerIds(cleanUserId)
  if (mutualIds.length === 0) return []

  const mutualObjectIds = mutualIds.map(id => new ObjectId(id))
  const likedSet = new Set(
    (currentUser.likedJourneys || []).map(id => id.toString())
  )

  const journeysCollection = await journeys()
  const docs = await journeysCollection
    .find({ userId: { $in: mutualObjectIds } })
    .sort({ createdOn: -1 })
    .skip(pagination.skip)
    .limit(pagination.limit)
    .toArray()

  return await enrichJourneys(docs, likedSet)
}

/**
 * Following feed:
 * Journeys from all users that currentUserId follows (including non-mutuals).
 */
export const getFollowingFeed = async (
  currentUserId,
  { limit = 20, skip = 0 } = {}
) => {
  const cleanUserId = validateObjectId(currentUserId, 'currentUserId')
  const pagination = parsePagination({ limit, skip })

  const usersCollection = await users()
  const currentUser = await usersCollection.findOne({
    _id: new ObjectId(cleanUserId)
  })
  if (!currentUser) {
    throw inputError('Current user not found')
  }

  const followingObjectIds = (currentUser.following || [])
    .map(id => id.toString())
    .filter(id => ObjectId.isValid(id))
    .map(id => new ObjectId(id))

  if (followingObjectIds.length === 0) return []

  const likedSet = new Set(
    (currentUser.likedJourneys || []).map(id => id.toString())
  )

  const journeysCollection = await journeys()
  const docs = await journeysCollection
    .find({ userId: { $in: followingObjectIds } })
    .sort({ createdOn: -1 })
    .skip(pagination.skip)
    .limit(pagination.limit)
    .toArray()

  return await enrichJourneys(docs, likedSet)
}

export default {
  getMutualFollowerIds,
  getRecommendedFeed,
  getFriendsFeed,
  getFollowingFeed
}
