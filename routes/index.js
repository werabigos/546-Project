import authRoutes from './auth.js';
import journeyRoutes from './journeys.js';
import mapPointsRoutes from './mapPoints.js';
import photosRoutes from './photos.js';
import followRoutes from './follows.js';
import feedRoutes from './feed.js';
import commentRoutes from './comments.js';
import { requireAuthentication } from '../middleware.js';

/**
 *  So the setup will be:
 *  1) /: the home page, a feed with recommended journeys
 *  2) /journeys: creation page for journeys
 *  more to come
 */

const constructorMethod = (app) => {
  app.use('/', authRoutes);
  app.use('/journeys', requireAuthentication,journeyRoutes);
  app.use("/journeys/:journeyId/mapPoints", mapPointsRoutes);
  app.use('/journeys/:journeyId/comments', commentRoutes);
  app.use("/journeys/:journeyId/mapPoints/:mapPointId/photos", photosRoutes);
  app.use('/follows', followRoutes);
  app.use('/feed', feedRoutes);

  app.use( (req, res) => {
    return res.status(404).render('error', {
      title: 'Error',
      num: '404',
      error: 'Page not found'
    });
  });
};
export default constructorMethod;
