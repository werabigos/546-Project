import {dbConnection} from './mongoConnection.js';

const getCollectionFn = (collection) => {
  let _col = undefined;

  return async () => {
    if (!_col) {
      const db = await dbConnection();
      _col = await db.collection(collection);
    }

    return _col;
  };
};

/* Collections:  */
export const users = getCollectionFn('users');
export const journeys = getCollectionFn('journeys');
export const mapPoints = getCollectionFn('mapPoints');
export const comments = getCollectionFn('comments');
export const photos = getCollectionFn('photos');

