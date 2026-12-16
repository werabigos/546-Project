import { Router } from "express";
import exifr from 'exifr';
import fs from "fs";
import multer from "multer";
import path from "path";
import { randomUUID } from "crypto";
import * as photosData from "../data/photos.js";

import {
    requireAuthentication,
    requireJourneyOwnership
} from "../middleware.js";

const router = Router({ mergeParams: true });

const uploadDir = "public/photos";
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            fs.mkdirSync(uploadDir, { recursive: true });
            cb(null, uploadDir);
        },
        filename: (req, file, cb) =>
            cb(null, randomUUID() + path.extname(file.originalname).toLowerCase())
    }),
    limits: { fileSize: 10 * 1024 * 1024 }
});

const handlePhotoUpload = (req, res, next) => {
    upload.single("photo")(req, res, (err) => {
        if (err) {
            return res.status(400).json({ error: err.message || "File upload error" });
        }
        next();
    });
};

router.route("/")
    .get(async (req, res) => {
        // Get all photos
    })
    .post(
        requireAuthentication,
        requireJourneyOwnership,
        handlePhotoUpload,
        async (req, res) => {
            try {
                // Add a photo
                if (!req.file) {
                    return res.status(400).json({ error: "Photo file is required" });
                }

                const { caption = "", timestamp: userTimestamp } = req.body || {};
                const { journeyId, mapPointId } = req.params;

                // time photo was taken
                let timestamp = new Date();
                // user's preference/manual input should be prioritized over metadata
                if (userTimestamp) {
                    timestamp = userTimestamp;
                }
                // try to get the metadata if user didn't provide timestamp
                else {
                    try {
                        const metadata = await exifr.parse(req.file.path, ['DateTimeOriginal']);
                        if (metadata && metadata.DateTimeOriginal) {
                            timestamp = metadata.DateTimeOriginal;
                        }
                    } catch {
                        return res.status(400).json({ error: 'Crashed while trying to retrieve metadata!' });
                    }
                }
                // get url: public/photos
                const imageURL = `/public/photos/${req.file.filename}`;
                // send information to mongodb
                const newPhoto = await photosData.addPhoto(
                    journeyId,
                    mapPointId,
                    imageURL,
                    timestamp,
                    caption
                );

                return res.status(201).json(newPhoto);
            } catch (e) {
                const status = e.status ?? (e.isInputError ? 400 : 500);
                return res.status(status).json({
                    error: status === 500
                        ? "Internal Server error"
                        : e.message
                });
            }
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