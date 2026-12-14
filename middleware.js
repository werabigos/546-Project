import journeysData from "./data/journeys.js";
import helpers from "./utils/helpers.js";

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


export const requireJourneyOwnership = async (req, res, next) => {
  const userId= helpers.validateObjectId(req.session.user._id);
  if (!userId) {
    return res.redirect('/signin');
  }
  let journeyId = req.params.journeyId;
  try{
    journeyId = helpers.validateObjectId(journeyId);
  }catch(e){
    return res.status(400).render("error", { title: "Error", num: "400", error: e.message ?? String(e) });
  }
  try{
    const journey = await journeysData.getJourneyById(journeyId);
    if (journey.userId.toString() !== userId) {
      return res.status(403).render("error", { title: "Error", num: "403", error:  "You do not have permission to modify this journey" });
    }
    req.journey = journey;
    next();
    
  }catch(e){
    if (e.status===404) {
      return res.status(404).render("error", { title: "Error", num: "404", error: "Journey not found" });
    }
    return res.status(500).render("error", { title: "Error", num: "500", error: "Internal Server Error" });
  }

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

