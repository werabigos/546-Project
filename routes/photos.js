import { Router } from "express";
import exifr from 'exifr';
import fs from "fs";
import {readFile} from 'fs/promises';
import multer from "multer";
import path from "path";
import { randomUUID } from "crypto";
import {inputError} from '../utils/helpers.js';
import * as photosData from "../data/photos.js";
import * as mapPointsData from "../data/mapPoints.js";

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
    limits: { fileSize: 10 * 1024 * 1024 },
    // allow only jpeg/jpg, and png photos
    fileFilter: (req, file, cb) => {
        ["image/jpeg", "image/png"].includes(file.mimetype) ? cb(null, true) : cb(new Error("only JPG, PNG photos allowed"));
    }
});

const handlePhotoUpload = (req, res, next) => {
    upload.array("photos", 10)(req, res, (err) => {
        if (err) {
            return res.status(400).json({ error: err.message || "File upload error" });
        }
        next();
    });
};

const processPhoto = async (req, photo, i) => {
    const { journeyId, mapPointId } = req.params;
    // use readFile to close the "file" to avoid crashing on photo upload
    const metadata = await exifr.parse(await readFile(photo.path)).catch(() => null);
    const timestamp = metadata?.DateTimeOriginal || [].concat(req.body.photoTimes ?? [])[i];
    if (!timestamp) throw inputError(`Enter a date for "${photo.originalname}".`);
    // prevent dates in the future
    if (new Date(timestamp) > new Date()) {throw inputError(`'${photo.originalname}' has a date in the future`)};
    const caption = [].concat(req.body.photoCaptions ?? [])[i] ?? "";
    return [journeyId, mapPointId, `/public/photos/${photo.filename}`, timestamp, caption];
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
            const newPhotos = [];
            try {
                // check for photos existing
                if (!req.files?.length) {
                    return res.status(400).json({ error: "At least one photo file is required" });
                }
                const allParams = [];
                // check that all photos are accounted for before pushing to mongo
                for (const [i, photo] of req.files.entries()) allParams.push(await processPhoto(req, photo, i));
                // if every photo has a date
                for (const param of allParams) newPhotos.push(await photosData.addPhoto(...param));

                return res.status(201).json(newPhotos);
            } catch (e) {
                // remove unused files
                if (newPhotos.length === 0) {
                    await Promise.all((req.files ?? []).map((f) => fs.promises.unlink(f.path).catch(() => {})));
                }
                const status = e.status ?? (e.isInputError ? 400 : 500);
                return res.status(status).json({
                    error: status === 500
                        ? "Internal Server error"
                        : e.message
                });
            }
        }
    );

router.route("/:photoId")
    .patch(
        requireAuthentication,
        requireJourneyOwnership,
        async (req, res) => {
            try {
                const {journeyId, mapPointId, photoId} = req.params;
                const {caption, timestamp} = req.body;
                const update = {};
                if (caption !== undefined) update.caption = caption;
                if (timestamp) update.timestamp = timestamp;
                const newPhoto = await photosData.updatePhoto(
                    journeyId,
                    mapPointId,
                    photoId,
                    update
                );
                if (timestamp) {
                    const photos = await photosData.getPhotosByMapPoint(journeyId, mapPointId); // already sorted
                    await mapPointsData.updateMapPoint(journeyId, mapPointId, { timestamp: photos[0].timestamp });
                }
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
    )
    .delete(
        requireAuthentication,
        requireJourneyOwnership,
        async (req, res) => {
            try {
                const {journeyId, mapPointId, photoId} = req.params;
                const deleteResult = await photosData.deletePhoto(journeyId, mapPointId, photoId);
                await fs.promises.unlink(path.join(uploadDir, path.basename(deleteResult.imageURL))).catch(() => {});
                return res.status(201).json(deleteResult);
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

// user is able to set desired cover photo
router.route("/:photoId/cover")
    .patch(
        requireAuthentication,
        requireJourneyOwnership,
        async (req, res) => {
            try {
                const {journeyId, mapPointId, photoId} = req.params;
                return res.json(await photosData.setCoverPhoto(journeyId, mapPointId, photoId));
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

export default router;