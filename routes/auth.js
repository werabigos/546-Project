/**
 *  handles these routes:
 *  /register
 *  /signin
 *  /signout
 */

import {createUser, authenticateUser} from '../data/users.js';
import * as helpers from '../utils/helpers.js';
import {redirectIfAuthenticated, requireAuthentication} from '../middleware.js';

// external
import {Router} from 'express';

// create router
const router = Router();

// somewhat helpful
const checkPasswordFormatting = (password, varName) => {
  if (password.length < 8) throw helpers.inputError(`${varName} must be at least 8 characters long`);
  if (password.match(/\s/)) throw helpers.inputError(`${varName} cannot contain spaces`);
  if (!password.match(/[A-Z]/)) throw helpers.inputError(`${varName} needs at least one uppercase letter`);
  if (!password.match(/[a-z]/)) throw helpers.inputError(`${varName} needs at least one lowercase letter`);
  if (!password.match(/[0-9]/)) throw helpers.inputError(`${varName} needs at least one digit`);
  if (!password.match(/[^A-Za-z0-9]/)) throw helpers.inputError(`${varName} needs at least one special character (besides a space)`);
};

router.route('/').get(async (req, res) => {
  // try to get the user from session
  const user = req.session.user;
  let isAuthenticated = false;

  // set fields
  if (user) isAuthenticated = true;

  try {
    if (isAuthenticated) {
      res.render('home', {
        title: 'Home',
        isAuthenticated: isAuthenticated,
        // render display preferences if authenticated
        displayPreferences: user.displayPreferences
      });
    } else {
      res.render('home', {
        title: 'Home',
        isAuthenticated: isAuthenticated
      });
    }
  } catch (e) {
    return res.status(500).render('error', {title: 'Error', error: 'Internal server error', num: '500'});
  }
});

// GET and POST /register must both use redirectIfAuthenticated.
router
  .route('/register')
  .get(redirectIfAuthenticated, async (req, res) => {
    try {
      res.render('register', {title: 'Register'});
    } catch (e) {
      return res.status(500).render('error', {title: 'Error', error: 'Internal server error', num: '500'});
    }
  })
  .post(redirectIfAuthenticated, async (req, res) => {
    // check that the req.body actually exists first
    const newUser = req.body ?? {};
    const KEYS = ['username', 'email', 'password', 'confirmPassword',
                  'backgroundColor', 'textColor'];
    // handle missing fields from request body
    const missingKeys = KEYS.filter((k) => !Object.prototype.hasOwnProperty.call(newUser, k));
    if (missingKeys.length > 0)
      return res.status(400).render('register', {title: 'Register', num: '400', missingKeys: missingKeys});

    // create field variables
    let username = newUser.username;
    let email = newUser.email;
    let password = newUser.password;
    let confirmPassword = newUser.confirmPassword;
    let backgroundColor = newUser.backgroundColor;
    let textColor = newUser.textColor;

    // validate createUser rules
    try {
      helpers.validateString(username, 'username');
      username = username.trim().toLowerCase();
      helpers.matchLettersDigits(username, 'username');
      helpers.checkBetweenRange(username.length, 'username', 3, 50);
    } catch (e) {
      return res.status(400).render('register', {title: 'Register', num:'400', error: e});
    }

    if (!password || typeof password !== 'string' || password === '')
      return res.status(400).render('register', {title: 'Register', num:'400', error: 'password must be a nonempty string'});
    try {
      helpers.validateString(confirmPassword, 'confirmPassword');
      checkPasswordFormatting(password, 'password');
      checkPasswordFormatting(confirmPassword, 'confirmPassword');
    } catch (e) {
      return res.status(400).render('register', {title: 'Register', num:'400', error: e});
    }
    // new: check that confirmPassword and password are the same value
    if (password !== confirmPassword) return res.status(400).render('register', {title: 'Register', num: '400', error:'password and confirmPassword do not match'});

    try {
      helpers.validateHexColor(backgroundColor, 'backgroundColor');
      helpers.validateHexColor(textColor, 'textColor');
    } catch (e) {
      return res.status(400).render('register', {title: 'Register', num:'400', error: e});
    }
    if (backgroundColor.toLowerCase() === textColor.toLowerCase())
      return res.status(400).render('register', {title: 'Register', num:'400', error: `backgroundColor and textColor cannot be the same hex value`});
    const displayPreferences = {backgroundColor: backgroundColor, textColor: textColor};
    
    try {
      // pass the new user's fields to createUser
      const createUserResult = await createUser(
        username,
        email,
        password,
        displayPreferences
      );
      if (createUserResult && Object.keys(createUserResult).length === 1 && createUserResult.userCreated)
        return res.redirect('/signin');
      else return res.status(400).render('register', {title: 'Register', num: '400', error: 'could not create new user'});
    } catch (e) {
      // catch any stray thrown strings from the try body
      if (typeof e === helpers.inputError) return res.status(400).render('register', {title: 'Register', num: '400', error: e});
      return res.status(500).render('error', {title: 'Error', num: '500', error: `Internal server error`});
    }
  });

// GET and POST /signin must both use redirectIfAuthenticated.
router
  .route('/signin')
  .get(redirectIfAuthenticated, async (req, res) => {
    res.render('signin', {title: 'Sign In'});
  })
  .post(redirectIfAuthenticated, async (req, res) => {
    const user = req.body ?? {};
    const KEYS = ['username', 'password'];
    // handle missing fields from request body
    const missingKeys = KEYS.filter((k) => !Object.prototype.hasOwnProperty.call(user, k));
    if (missingKeys.length > 0)
      return res.status(400).render('signin', {title: 'Sign In', num: '400', missingKeys: missingKeys});

    // validate fields
    let username = user.username;
    let password = user.password;
    if (!password || typeof password !== 'string' || password === '')
      return res.status(400).render('signin', {title: 'Sign In', num:'400', error: 'password must be a nonempty string'});
    try {
      helpers.validateString(username, 'username')
      username = username.trim().toLowerCase();
      helpers.matchLettersDigits(username, 'username');
      helpers.checkBetweenRange(username.length, 'username', 3, 50);
    } catch (e) {
      return res.status(400).render('signin', {title: 'Sign In', num: '400', error: e});
    }
    
    // call authenticateUser
    try {
      const result = await authenticateUser(username, password);
      if (result) {
        req.session.user = result;
        return res.redirect('/profile');
      }
    } catch (e) {
      // catch thrown string errors (e.g. username/password incorrect)
      if (typeof e === helpers.inputError) return res.status(400).render('signin', {title: 'Sign In', num: '400', error: e});
      return res.status(500).render('error', {title: 'Error', num: '500', error: 'Internal server error'});
    }
  });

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

// GET /signout uses requireAuthentication.
router.route('/signout').get(requireAuthentication, async (req, res) => {
  // Destroy req.session, clear EventAuthState, then render the signout page.
  try {
    req.session.destroy((e) => {
      if (e) return res.status(500).render('error', {title: 'Error', num: '500', error: 'Internal server error'});
      res.clearCookie('EventAuthState');
      return res.render('signout', {title: 'Sign Out'});
    });
  } catch (e) {
    return res.status(500).render('error', {title: 'Error', num: '500', error: 'Internal server error'});
  }
});

export default router;