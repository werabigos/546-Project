import authRoutes from './auth.js';
import journeyRoutes from './journeys.js';

/**
 *  So the setup will be:
 *  1) /: the home page, a feed with recommended journeys
 *  2) /journeys: creation page for journeys
 *  more to come
 */

const constructorMethod = (app) => {
  app.use('/', authRoutes);
  app.use('/journeys', journeyRoutes);

  app.use(/(.*)/, (req, res) => {
    return res.status(404).render('error', {
      title: 'Error',
      num: '404',
      error: 'Page not found'
    });
  });
};
export default constructorMethod;
