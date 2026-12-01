# 546-Project

## TODO

### Setup
- [ ] Commit `package-lock.json` (remove it from `.gitignore`)
- [ ] Add `.env` to `.gitignore` and create a `.env` with the MongoDB URL and DB name
- [ ] Read database settings from environment variables in `config/settings.js`
- [ ] Decide whether `public/fonts/` is needed (remove it if using a CDN)

### Backend foundation
- [ ] Set up Express in `app.js` (body parsers, static files, route mounts, error handler)
- [ ] Add `middleware/errorHandler.js` and `utils/errors.js` (`AppError`)
- [ ] Add `middleware/auth.js`
- [ ] Add `data/helpers.js` with shared validation functions
- [ ] Add `middleware/validate.js` to run those helpers in routes

### Data layer
- [ ] `data/users.js`
- [ ] `data/journeys.js` (create, edit, delete with cascade)
- [ ] `data/photos.js`
- [ ] `data/comments.js`
- [ ] `data/mapPoints.js`
- [ ] `data/follows.js`
- [ ] `data/feed.js` (home recommendations, friends timeline)
- [ ] `data/search.js` (location, destination, hashtags)
- [ ] `data/timeline.js` (sort by EXIF or edited date)

### Routes
- [ ] `routes/auth.js`
- [ ] `routes/users.js`
- [ ] `routes/journeys.js`
- [ ] `routes/photos.js`
- [ ] `routes/comments.js`
- [ ] `routes/mapPoints.js`
- [ ] `routes/follows.js`
- [ ] `routes/feed.js`
- [ ] Mount all routes in `routes/index.js`

### Photos and location
- [ ] Set up `multer` in `middleware/upload.js` (file types, size limits)
- [ ] `utils/exif.js` to read GPS and timestamp data
- [ ] `utils/geo.js` to cluster photo locations
- [ ] Handle missing EXIF data (require manual location and time)
- [ ] Store uploads in `uploads/` and serve them through an auth check

### Frontend
- [ ] Create journey page (`public/js/create.js`)
- [ ] Home page with recommendations (`public/js/home.js`)
- [ ] Friends feed (`public/js/feed.js`)
- [ ] Journey timeline and comments (`public/js/journey.js`)
- [ ] Map view (`public/js/map.js`)
- [ ] Decide whether pages are server-rendered (`views/`) or client-rendered

### Later
- [ ] Video uploads
- [ ] Live location tracking (backlog)
- [ ] Price sharing per location or transport
- [ ] Tag friends on trip paths

## Team notes
- Add your name next to a task when you start it, e.g. `- [ ] (@name) ...`
- Mark tasks `[x]` when merged
