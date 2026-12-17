import { Router } from "express";
import {
    requireAuthentication,
    requireJourneyOwnership
} from "../middleware.js";
import * as mapPointsData from "../data/mapPoints.js";
import * as photosData from "../data/photos.js";
import exifr from "exifr";
import fs from "fs";
import multer from "multer";
import path from "path";
import { randomUUID } from "crypto";
const router = Router({ mergeParams: true });

const uploadDir = "public/photos";
fs.mkdirSync(uploadDir, { recursive: true });

// multer setup for photos
const upload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            fs.mkdirSync(uploadDir, { recursive: true });
            cb(null, uploadDir);
        },
        filename: (req, file, cb) => 
            cb(null, randomUUID() + path.extname(file.originalname).toLowerCase())
    }),
    limits: { fileSize: 10 * 1024 * 1024},
    fileFilter: (req, file, cb) => {
        ["image/jpeg", "image/png"].includes(file.mimetype) ? cb(null, true) : cb(new Error("only JPG, PNG photos allowed"));
    }
});

// max 10 photos
const handlePhotoUpload = (req, res, next) => {
    upload.array("photos", 10)(req, res, (err) => {
        if (err) {
            return res.status(400).json({ error: err.message || "File upload error" });
        }
        next();
    });
};

// Routes for all map points within a specific journey
router.route("/")
    .get(requireAuthentication, async (req, res) => {
        // Get all map points
        try {
            const journeyId = req.params.journeyId;
            const mapPoints = await mapPointsData.getAllMapPoints(journeyId);
            return res.status(200).json(mapPoints);
        } catch (e) {
            const status = e.status ?? (e.isInputError ? 400 : 500);
            return res.status(status).json({
                error:status===500
                ? "Internal Server error"
                : e.message
            })
        }
    })
    .post(requireAuthentication, requireJourneyOwnership, handlePhotoUpload, async (req, res) => {
        // Add a map point
        try{
            if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
                return res.status(400).json({
                    error: "Invalid request body"
                });
            }
            const journeyId = req.params.journeyId;
            // parse photo for metadata
            const files = req.files ?? [];
            const metadatas = await Promise.all(files.map(async (f) => 
                // close "file" after reading or app will crash on photo upload
                (await exifr.parse(await fs.promises.readFile(f.path)).catch(() => null)) ?? {}
            ));
            const {latitude, longitude, timestamp, description=""} = req.body;
            const photoTimes = [].concat(req.body.photoTimes ?? []);
            const captions = [].concat(req.body.photoCaptions ?? []);
            const times = metadatas.map((m,i) => m.DateTimeOriginal || photoTimes[i]);

            // take user's manual input for location, or take the first photo with location
            let lat;
            let long;
            let time;
            const coords = metadatas.find((m) => Number.isFinite(m.latitude) && Number.isFinite(m.longitude));
            const known = times.filter(Boolean).map((t) => new Date(t));
            // convert lat, long to numbers from strings
            if (latitude !== undefined && latitude !== "") lat = Number(latitude); else lat = coords?.latitude;
            if (longitude !== undefined && longitude !== "") long = Number(longitude); else long = coords?.longitude;
            if (timestamp) time = timestamp;
            else if (known.length) time = new Date(Math.min(...known));

            // require user to enter info manually if metadata doesn't go through on one or more photos
            const missing = files.filter((f, i) => !times[i]).map((f) => `date for ${f.originalname}`);
            if (lat === undefined || lat === null || Number.isNaN(lat)) missing.push("latitude");
            if (long === undefined || long === null || Number.isNaN(long)) missing.push("longitude");
            if (!time) missing.push("time photo was taken");
            if (missing.length > 0) {
                // don't give any photos
                await Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));
                // tell user what they need to enter manually
                return res.status(400).json({error: `Please enter: ${missing.join(", ")}`, needsManual: true});
            }

            if (captions.some((c) => c.trim().length > 500)) {
                await Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));
                return res.status(400).json({ error: "Captions cannot exceed 500 characters" });
            }
            // prevent times in the future
            if ([time, ...times].some((t) => new Date(t) > new Date())) {
                await Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));
                return res.status(400).json({error: "Dates cannot be set in the future"});
            }
            const newMapPoint = await mapPointsData.addMapPoints(journeyId, [lat, long], description, time);
            for (const [i, f] of files.entries()) {
                await photosData.addPhoto(
                    journeyId,
                    newMapPoint._id.toString(),
                    `/public/photos/${f.filename}`,
                    times[i], 
                    captions[i]
                );
            }
            
            return res.status(201).json(newMapPoint);
        }catch(e){
            const status = e.status ?? (e.isInputError ? 400 : 500);
            return res.status(status).json({
                error:status===500
                ? "Internal Server error"
                : e.message
            });
        }
    });

// Routes for specific map points
router.route("/:mapPointId")
    .get(requireAuthentication,requireJourneyOwnership, async (req, res) => {
        // Get a specific map point
        try{
            const journeyId = req.params.journeyId;
            const mapPointId = req.params.mapPointId;
            const mapPoint = await mapPointsData.getMapPointById(journeyId,mapPointId);
            return res.status(200).json(mapPoint);
        }catch(e){
            const status = e.status ?? (e.isInputError ? 400 : 500);
            return res.status(status).json({
                error:status===500
                ? "Internal Server error"
                : e.message
            });
        }
        })
    .patch(requireAuthentication,requireJourneyOwnership, async (req, res) => {
        // Update a map point
        
        try{
            const journeyId = req.params.journeyId;
            const mapPointId = req.params.mapPointId;
            if (
                !req.body ||
                typeof req.body !== "object" ||
                Array.isArray(req.body)
            ) {
                return res.status(400).json({
                    error: "Invalid request body"
                });
            }
            const {description, coordinates, timestamp} = req.body;
            const updatedMapPoint = await mapPointsData.updateMapPoint(journeyId, mapPointId, {description, coordinates, timestamp});
            return res.status(200).json(updatedMapPoint);
        }catch(e){
            const status = e.status ?? (e.isInputError ? 400 : 500);
            return res.status(status).json({
                error:status===500
                ? "Internal Server error"
                : e.message
            });
        }
    })
    .delete(requireAuthentication,requireJourneyOwnership, async (req, res) => {
        // Delete a map point
        try{
            const journeyId = req.params.journeyId;
            const mapPointId = req.params.mapPointId;
            await mapPointsData.removeMapPoint(journeyId,mapPointId);
            res.status(200).json({ deleted: true });
        }catch(e){
            const status = e.status ?? (e.isInputError ? 400 : 500);
            return res.status(status).json({
                error:status===500
                ? "Internal Server error"
                : e.message
            });
        }
    });
export default router;