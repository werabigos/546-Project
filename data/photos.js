import { ObjectId } from 'mongodb'
import { journeys } from '../config/mongoCollections.js'
import {
  validateString,
  validateObjectId,
  inputError,
  checkBetweenRange
} from '../utils/helpers.js'

const validateImageURL = imageURL => {
  validateString(imageURL, 'imageURL')
  const trimmed = imageURL.trim()
  const isLocalPath = trimmed.startsWith('/')
  const isHttpUrl = /^https?:\/\/.+/i.test(trimmed)
  if (!isLocalPath && !isHttpUrl) {
    throw inputError(
      "imageURL must be a valid relative path (starting with '/') or http(s) URL"
    )
  }
  return trimmed
}

const normalizeTimestamp = timestamp => {
  if (timestamp instanceof Date) {
    if (isNaN(timestamp.getTime())) {
      throw inputError('timestamp must be a valid Date')
    }
    return timestamp
  }
  validateString(timestamp, 'timestamp')
  const parsed = new Date(timestamp.trim())
  if (isNaN(parsed.getTime())) {
    throw inputError('timestamp must be a valid Date or date string')
  }
  return parsed
}

const validateCaption = caption => {
  if (caption === undefined || caption === null) return ''
  validateString(caption, 'caption', true)
  const trimmed = caption.trim()
  if (trimmed.length > 0) {
    checkBetweenRange(trimmed.length, 'caption', 1, 500)
  }
  return trimmed
}

/**
 * Add a photo to a specific mapPoint inside a journey.
 * Automatically sets coverPhoto (as an ObjectId) if the mapPoint doesn't have one yet.
 */
export const addPhoto = async (
  journeyId,
  mapPointId,
  imageURL,
  timestamp = new Date(),
  caption = ''
) => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')
  const cleanMapPointId = validateObjectId(mapPointId, 'mapPointId')
  const cleanImageURL = validateImageURL(imageURL)
  const validDate = normalizeTimestamp(timestamp)
  const cleanCaption = validateCaption(caption)

  const journeysCollection = await journeys()
  const journey = await journeysCollection.findOne({
    _id: new ObjectId(cleanJourneyId),
    'mapPoints._id': new ObjectId(cleanMapPointId)
  })

  if (!journey) {
    throw inputError('Journey or mapPoint not found')
  }

  const targetPoint = journey.mapPoints.find(
    mp => mp._id.toString() === cleanMapPointId
  )

  const newPhoto = {
    _id: new ObjectId(),
    imageURL: cleanImageURL,
    timestamp: validDate,
    caption: cleanCaption
  }

  const updateOps = {
    $push: { 'mapPoints.$.photos': newPhoto }
  }

  if (!targetPoint.coverPhoto) {
    updateOps.$set = { 'mapPoints.$.coverPhoto': newPhoto._id }
  }

  const updateResult = await journeysCollection.updateOne(
    {
      _id: new ObjectId(cleanJourneyId),
      'mapPoints._id': new ObjectId(cleanMapPointId)
    },
    updateOps
  )

  if (!updateResult.acknowledged || updateResult.modifiedCount === 0) {
    throw new Error('Could not add photo to mapPoint')
  }

  return newPhoto
}

/**
 * Get all photos for a specific mapPoint (sorted chronologically by timestamp).
 */
export const getPhotosByMapPoint = async (journeyId, mapPointId) => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')
  const cleanMapPointId = validateObjectId(mapPointId, 'mapPointId')

  const journeysCollection = await journeys()
  const journey = await journeysCollection.findOne({
    _id: new ObjectId(cleanJourneyId)
  })
  if (!journey) {
    throw inputError('Journey not found')
  }

  const mapPoint = (journey.mapPoints || []).find(
    mp => mp._id.toString() === cleanMapPointId
  )
  if (!mapPoint) {
    throw inputError('MapPoint not found')
  }

  return [...(mapPoint.photos || [])].sort(
    (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
  )
}

/**
 * Get all photos across an entire journey, annotated with their mapPointId and coordinates.S
 */
export const getPhotosByJourney = async journeyId => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')

  const journeysCollection = await journeys()
  const journey = await journeysCollection.findOne({
    _id: new ObjectId(cleanJourneyId)
  })
  if (!journey) {
    throw inputError('Journey not found')
  }

  const allPhotos = []
  for (const mp of journey.mapPoints || []) {
    for (const photo of mp.photos || []) {
      allPhotos.push({
        ...photo,
        mapPointId: mp._id.toString(),
        coordinates: mp.coordinates,
        isCover: mp.coverPhoto?.toString() === photo._id.toString()
      })
    }
  }

  return allPhotos.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
}

/**
 * Get a single photo subdocument by ID.
 */
export const getPhotoById = async (journeyId, mapPointId, photoId) => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')
  const cleanMapPointId = validateObjectId(mapPointId, 'mapPointId')
  const cleanPhotoId = validateObjectId(photoId, 'photoId')

  const photos = await getPhotosByMapPoint(cleanJourneyId, cleanMapPointId)
  const photo = photos.find(p => p._id.toString() === cleanPhotoId)
  if (!photo) {
    throw inputError('Photo not found')
  }
  return photo
}

/**
 * Update a photo's caption, timestamp, or imageURL.
 */
export const updatePhoto = async (
  journeyId,
  mapPointId,
  photoId,
  updateData
) => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')
  const cleanMapPointId = validateObjectId(mapPointId, 'mapPointId')
  const cleanPhotoId = validateObjectId(photoId, 'photoId')

  if (
    !updateData ||
    typeof updateData !== 'object' ||
    Array.isArray(updateData) ||
    Object.keys(updateData).length === 0
  ) {
    throw inputError('updateData must be a non-empty object')
  }

  const setFields = {}
  if (Object.hasOwn(updateData, 'caption')) {
    setFields['mapPoints.$[mp].photos.$[ph].caption'] = validateCaption(
      updateData.caption
    )
  }
  if (Object.hasOwn(updateData, 'timestamp')) {
    // prevent dates in the future
    if (new Date(updateData.timestamp) > new Date()) {
      throw helpers.inputError("Date cannot be in the future");
    }
    setFields['mapPoints.$[mp].photos.$[ph].timestamp'] = normalizeTimestamp(
      updateData.timestamp
    )
  }
  if (Object.hasOwn(updateData, 'imageURL')) {
    setFields['mapPoints.$[mp].photos.$[ph].imageURL'] = validateImageURL(
      updateData.imageURL
    )
  }

  if (Object.keys(setFields).length === 0) {
    throw inputError('No valid fields to update')
  }

  const journeysCollection = await journeys()
  const result = await journeysCollection.updateOne(
    { _id: new ObjectId(cleanJourneyId) },
    { $set: setFields },
    {
      arrayFilters: [
        { 'mp._id': new ObjectId(cleanMapPointId) },
        { 'ph._id': new ObjectId(cleanPhotoId) }
      ]
    }
  )

  if (!result.acknowledged || result.matchedCount === 0) {
    throw inputError('Could not update photo')
  }

  return await getPhotoById(cleanJourneyId, cleanMapPointId, cleanPhotoId)
}

/**
 * Set a specific photo as the coverPhoto (ObjectId) for its mapPoint album.
 */
export const setCoverPhoto = async (journeyId, mapPointId, photoId) => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')
  const cleanMapPointId = validateObjectId(mapPointId, 'mapPointId')
  const cleanPhotoId = validateObjectId(photoId, 'photoId')

  await getPhotoById(cleanJourneyId, cleanMapPointId, cleanPhotoId)

  const journeysCollection = await journeys()
  const result = await journeysCollection.updateOne(
    {
      _id: new ObjectId(cleanJourneyId),
      'mapPoints._id': new ObjectId(cleanMapPointId)
    },
    { $set: { 'mapPoints.$.coverPhoto': new ObjectId(cleanPhotoId) } }
  )

  if (!result.acknowledged || result.matchedCount === 0) {
    throw new Error('Could not update cover photo')
  }

  return { mapPointId: cleanMapPointId, coverPhoto: cleanPhotoId }
}

/**
 * Move a photo from one mapPoint to another within the same journey.
 */
export const movePhotoToMapPoint = async (
  journeyId,
  fromMapPointId,
  toMapPointId,
  photoId
) => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')
  const cleanFromId = validateObjectId(fromMapPointId, 'fromMapPointId')
  const cleanToId = validateObjectId(toMapPointId, 'toMapPointId')
  const cleanPhotoId = validateObjectId(photoId, 'photoId')

  if (cleanFromId === cleanToId) {
    throw inputError('Source and destination mapPoints must be different')
  }

  const photo = await getPhotoById(cleanJourneyId, cleanFromId, cleanPhotoId)

  const journeysCollection = await journeys()
  const journey = await journeysCollection.findOne({
    _id: new ObjectId(cleanJourneyId)
  })
  const toPoint = (journey.mapPoints || []).find(
    mp => mp._id.toString() === cleanToId
  )
  if (!toPoint) {
    throw inputError('Destination mapPoint not found')
  }

  await deletePhoto(cleanJourneyId, cleanFromId, cleanPhotoId)

  const updateOps = { $push: { 'mapPoints.$.photos': photo } }
  if (!toPoint.coverPhoto) {
    updateOps.$set = { 'mapPoints.$.coverPhoto': photo._id }
  }

  const pushResult = await journeysCollection.updateOne(
    {
      _id: new ObjectId(cleanJourneyId),
      'mapPoints._id': new ObjectId(cleanToId)
    },
    updateOps
  )

  if (!pushResult.acknowledged || pushResult.modifiedCount === 0) {
    throw new Error('Could not move photo to destination mapPoint')
  }

  return photo
}

/**
 * Delete a photo from a mapPoint.
 * If the deleted photo was the coverPhoto, reassigns coverPhoto to the next remaining photo's ObjectId or null.
 */
export const deletePhoto = async (journeyId, mapPointId, photoId) => {
  const cleanJourneyId = validateObjectId(journeyId, 'journeyId')
  const cleanMapPointId = validateObjectId(mapPointId, 'mapPointId')
  const cleanPhotoId = validateObjectId(photoId, 'photoId')

  const journeysCollection = await journeys()
  const journey = await journeysCollection.findOne({
    _id: new ObjectId(cleanJourneyId)
  })
  if (!journey) {
    throw inputError('Journey not found')
  }

  const mapPoint = (journey.mapPoints || []).find(
    mp => mp._id.toString() === cleanMapPointId
  )
  if (!mapPoint) {
    throw inputError('MapPoint not found')
  }

  const targetPhoto = (mapPoint.photos || []).find(
    p => p._id.toString() === cleanPhotoId
  )
  if (!targetPhoto) {
    throw inputError('Photo not found')
  }

  const remainingPhotos = (mapPoint.photos || []).filter(
    p => p._id.toString() !== cleanPhotoId
  )

  const updateOps = {
    $pull: { 'mapPoints.$.photos': { _id: new ObjectId(cleanPhotoId) } }
  }

  if (mapPoint.coverPhoto?.toString() === cleanPhotoId) {
    const nextCover = remainingPhotos.length > 0 ? remainingPhotos[0]._id : null
    updateOps.$set = { 'mapPoints.$.coverPhoto': nextCover }
  }

  const result = await journeysCollection.updateOne(
    {
      _id: new ObjectId(cleanJourneyId),
      'mapPoints._id': new ObjectId(cleanMapPointId)
    },
    updateOps
  )

  if (!result.acknowledged || result.modifiedCount === 0) {
    throw new Error('Could not delete photo')
  }

  return {
    deleted: true,
    photoId: cleanPhotoId,
    imageURL: targetPhoto.imageURL
  }
}

export default {
  addPhoto,
  getPhotosByMapPoint,
  getPhotosByJourney,
  getPhotoById,
  updatePhoto,
  setCoverPhoto,
  movePhotoToMapPoint,
  deletePhoto
}
