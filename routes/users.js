import express from 'express';
import { requireAuthentication } from '../middleware.js';
import * as helpers from '../utils/helpers.js';

const router = express.Router();
// GET /profile uses requireAuthentication.
router.route('/profile').get(requireAuthentication, async (req, res) => {
  const user = req.session.user;
  if (!user) return res.redirect('/');
  try {
    res.render('profile', {
      title: 'Profile',
      isAuthenticated: true,
      displayPreferences: user.displayPreferences,
      createdOn: helpers.formatMDY(new Date(user.createdOn)),
      username: user.username
    });
  } catch (e) {
    return res.status(500).render('error', {title: 'Error', num: '500', error: 'Internal server error'});
  }
});

export default router;