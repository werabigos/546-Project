import { Router } from "express";
import exifr from 'exifr';

import {
    requireAuthentication,
    requireJourneyOwnership
} from "../middleware.js";

const router = Router({ mergeParams: true });

router.route("/")
    .get(async (req, res) => {
        // Get all photos
    })
    .post(
        requireAuthentication,
        requireJourneyOwnership,
        async (req, res) => {
            // Add a photo
            const { caption, timestamp: userTimestamp } = req.body;
            const { journeyId, mapPointId } = req.params;

            // time photo was taken
            let timestamp = new Date();
            // user's preference/manual input should be prioritized over metadata
            if (userTimestamp)
            try {
                timestamp = userTimestamp;
            } catch {
                return res.status(400).render('error', {title: 'Error', num: '400', error: 'Invalid timestamp'});
            }
            // try to get the metadata if user didn't provide timestamp
            else {
                try {
                    const metadata = await exifr.parse(req.file.path, ['DateTimeOriginal']);
                    timestamp = metadata.DateTimeOriginal;
                } catch {
                    return res.status(400).render('error', {title: 'Error', num: '400', error: 'Crashed while trying to retrieve metadata!'});
                }
            }
            // get url: public/photos
            const imageURL = `/photos/${req.file.filename}`;
            // send information to mongodb
            const newPhoto = await photosData.addPhoto(
                journeyId,
                mapPointId,
                imageURL,
                timestamp,
                caption
            );

            return res.status(201).json(newPhoto);
        }
    );

router.route("/:photoId") // TODO is this necessary?
    .get(async (req, res) => {
        // Get a specific photo
    })
    .patch(
        requireAuthentication,
        requireJourneyOwnership,
        async (req, res) => {
            // Update a photo
        }
    )
    .delete(
        requireAuthentication,
        requireJourneyOwnership,
        async (req, res) => {
            // Delete a photo
        }
    );

export default router;