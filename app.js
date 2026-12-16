import express from 'express';
const app = express();
import session from 'express-session';
import exphbs from 'express-handlebars';
import usersRoutes from './routes/users.js';

app.engine('handlebars', exphbs.engine({defaultLayout:'main'}));
app.set('view engine', 'handlebars');

//import {requestLogger} from './middleware.js';
import configRoutes from './routes/index.js';

app.engine('handlebars', exphbs.engine({defaultLayout: 'main'}));
app.set('view engine', 'handlebars');

app.use('/public', express.static('public'));
app.use('/leaflet', express.static('node_modules/leaflet/dist'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    name: 'EventAuthState',
    secret: 'some secret string!',
    resave: false,
    saveUninitialized: false
  })
);

//app.use(requestLogger);

// APPLICATION ROUTES
app.use('/', usersRoutes);
configRoutes(app);

app.listen(3000, () => {
  console.log("We've now got a server!");
  console.log('Your routes will be running on http://localhost:3000');
});