// Runs for every application-route request and logs:
// - new Date().toUTCString()
// - req.method
// - req.path
// - whether req.session.user exists
export const requestLogger = (req, res, next) => {
  console.log(`[${new Date().toUTCString()}]: ${req.method} ${req.path} ${req.session.user ? `Authenticated` : 'Not authenticated'}`);
  next();
};

// Reused for:
// GET  /signin
// POST /signin
// GET  /register
// POST /register
//
// If NOT authenticated -> next()
// If authenticated -> redirect to / (home page)
export const redirectIfAuthenticated = (req, res, next) => {
  const user = req.session.user;
  if (user) {
    return res.redirect('/');
  } else next();
};

// Reused for:
// GET /profile
// GET /signout
//
// If NOT authenticated -> redirect to /signin
// If authenticated -> next()
export const requireAuthentication = (req, res, next) => {
  const user = req.session.user;
  if (user) next();
  else return res.redirect('/signin');
};



/* 
 * Middleware to set the page style for specific routes.
 * Usage:
 *   app.use(setPageStyle('auth', ['/register', '/signin']));
 */
export const setPageStyle = (style) => (req, res, next) => {
  res.locals.pageStyle = style;
  next();
};

