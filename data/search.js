import { ObjectId } from 'mongodb'
import { journeys, users } from '../config/mongoCollections.js'
import { validateString, inputError } from '../utils/helpers.js'

const escapeRegex = str => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// strip leading # so we can match both "beach" and "#beach"
const stripHash = tag => {
  validateString(tag, 'hashtag')
  const bare = tag.trim().replace(/^#+/, '')
  if (!bare) throw inputError('hashtag cannot be empty')
  return bare
}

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

const attachAuthors = async journeyDocs => {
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

  return journeyDocs.map(j => ({
    ...j,
    _id: j._id.toString(),
    userId: j.userId.toString(),
    authorUsername: authorMap.get(j.userId.toString()) || 'Unknown User',
    coverImage: getJourneyCoverImage(j),
    mapPointsCount: (j.mapPoints || []).length,
    commentsCount: (j.comments || []).length
  }))
}

/**
 * Search and filter journeys by keyword, start, destination, location, hashtags,
 * date range, minimum likes, and/or Leaflet map bounding box.
 */
export const searchJourneys = async (filters = {}) => {
  if (
    typeof filters !== 'object' ||
    filters === null ||
    Array.isArray(filters)
  ) {
    throw inputError('filters must be an object')
  }

  const {
    query,
    start,
    destination,
    location,
    hashtags,
    startDate,
    endDate,
    minLikes,
    bounds, // Leaflet viewport bounds: { north, south, east, west }
    sortBy = 'recent',
    limit = 20,
    skip = 0
  } = filters

  const cleanLimit = Number(limit)
  const cleanSkip = Number(skip)
  if (!Number.isInteger(cleanLimit) || cleanLimit < 1 || cleanLimit > 100) {
    throw inputError('limit must be an integer between 1 and 100')
  }
  if (!Number.isInteger(cleanSkip) || cleanSkip < 0) {
    throw inputError('skip must be a non-negative integer')
  }

  const andConditions = []

  // general keyword search across journey fields, mapPoint descriptions, and photo captions
  if (query !== undefined && query !== null && String(query).trim() !== '') {
    validateString(query, 'query')
    const regex = new RegExp(escapeRegex(query.trim()), 'i')
    andConditions.push({
      $or: [
        { start: regex },
        { destination: regex },
        { description: regex },
        { hashtags: regex },
        { 'mapPoints.description': regex },
        { 'mapPoints.photos.caption': regex }
      ]
    })
  }

  if (start !== undefined && start !== null && String(start).trim() !== '') {
    validateString(start, 'start')
    andConditions.push({ start: new RegExp(escapeRegex(start.trim()), 'i') })
  }

  if (
    destination !== undefined &&
    destination !== null &&
    String(destination).trim() !== ''
  ) {
    validateString(destination, 'destination')
    andConditions.push({
      destination: new RegExp(escapeRegex(destination.trim()), 'i')
    })
  }

  if (
    location !== undefined &&
    location !== null &&
    String(location).trim() !== ''
  ) {
    validateString(location, 'location')
    const locRegex = new RegExp(escapeRegex(location.trim()), 'i')
    andConditions.push({
      $or: [
        { start: locRegex },
        { destination: locRegex },
        { 'mapPoints.description': locRegex }
      ]
    })
  }

  // filter by one or more hashtags (matches hashtags array, journey description, or photo captions)
  if (hashtags !== undefined && hashtags !== null) {
    const rawTags = Array.isArray(hashtags) ? hashtags : [hashtags]
    const bareTags = rawTags
      .filter(t => typeof t === 'string' && t.trim() !== '')
      .map(t => stripHash(t))

    for (const bare of bareTags) {
      const tagArrayRegex = new RegExp(`^#?${escapeRegex(bare)}$`, 'i')
      const inlineTagRegex = new RegExp(`#${escapeRegex(bare)}(?:\\b|$)`, 'i')
      andConditions.push({
        $or: [
          { hashtags: tagArrayRegex },
          { description: inlineTagRegex },
          { 'mapPoints.photos.caption': inlineTagRegex }
        ]
      })
    }
  }

  // date range filter
  if (startDate || endDate) {
    const dateCond = {}
    if (startDate) {
      const d = new Date(startDate)
      if (isNaN(d.getTime())) throw inputError('Invalid startDate')
      dateCond.$gte = d
    }
    if (endDate) {
      const d = new Date(endDate)
      if (isNaN(d.getTime())) throw inputError('Invalid endDate')
      dateCond.$lte = d
    }
    andConditions.push({ createdOn: dateCond })
  }

  // min likes filter
  if (minLikes !== undefined && minLikes !== null && minLikes !== '') {
    const min = Number(minLikes)
    if (!Number.isFinite(min) || min < 0) {
      throw inputError('minLikes must be a non-negative number')
    }
    andConditions.push({ likesCount: { $gte: min } })
  }

  // Leaflet bounding box filter: coordinates stored as [lat, lng]
  if (bounds && typeof bounds === 'object') {
    const north = Number(bounds.north)
    const south = Number(bounds.south)
    const east = Number(bounds.east)
    const west = Number(bounds.west)

    if (
      ![north, south, east, west].every(Number.isFinite) ||
      south > north ||
      south < -90 ||
      north > 90 ||
      west < -180 ||
      east > 180
    ) {
      throw inputError('Invalid map bounds')
    }

    andConditions.push({
      mapPoints: {
        $elemMatch: {
          'coordinates.0': { $gte: south, $lte: north },
          'coordinates.1': { $gte: west, $lte: east }
        }
      }
    })
  }

  let sortOption
  switch (sortBy) {
    case 'popular':
      sortOption = { likesCount: -1, createdOn: -1 }
      break
    case 'oldest':
      sortOption = { createdOn: 1 }
      break
    case 'recent':
    default:
      sortOption = { createdOn: -1 }
      break
  }

  const mongoFilter = andConditions.length > 0 ? { $and: andConditions } : {}
  const journeysCollection = await journeys()
  const docs = await journeysCollection
    .find(mongoFilter)
    .sort(sortOption)
    .skip(cleanSkip)
    .limit(cleanLimit)
    .toArray()

  return await attachAuthors(docs)
}

/**
 * Wrapper for searching journeys by a single hashtag.
 */
export const searchByHashtag = async (hashtag, options = {}) => {
  const cleanTag = stripHash(hashtag)
  return await searchJourneys({ ...options, hashtags: [cleanTag] })
}

/**
 * Get most frequently used hashtags across all journeys.
 */
export const getPopularHashtags = async (limit = 10) => {
  const cleanLimit = Number(limit)
  if (!Number.isInteger(cleanLimit) || cleanLimit < 1 || cleanLimit > 50) {
    throw inputError('limit must be an integer between 1 and 50')
  }

  const journeysCollection = await journeys()
  const results = await journeysCollection
    .aggregate([
      { $unwind: '$hashtags' },
      {
        $project: {
          cleanTag: {
            $toLower: {
              $ltrim: { input: '$hashtags', chars: '# ' }
            }
          }
        }
      },
      { $match: { cleanTag: { $ne: '' } } },
      { $group: { _id: '$cleanTag', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: cleanLimit },
      { $project: { _id: 0, hashtag: '$_id', count: 1 } }
    ])
    .toArray()

  return results
}

/**
 * Search users by partial username (case-insensitive).
 */
export const searchUsers = async (query, limit = 20) => {
  validateString(query, 'query')
  const cleanLimit = Number(limit)
  if (!Number.isInteger(cleanLimit) || cleanLimit < 1 || cleanLimit > 100) {
    throw inputError('limit must be an integer between 1 and 100')
  }

  const usersCollection = await users()
  const regex = new RegExp(escapeRegex(query.trim()), 'i')

  const docs = await usersCollection
    .find({ username: regex })
    .project({ _id: 1, username: 1, createdOn: 1 })
    .limit(cleanLimit)
    .toArray()

  return docs.map(u => ({
    _id: u._id.toString(),
    username: u.username,
    createdOn: u.createdOn
  }))
}

export default {
  searchJourneys,
  searchByHashtag,
  getPopularHashtags,
  searchUsers
}
