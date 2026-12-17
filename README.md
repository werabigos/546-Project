# Journeys - CS546 Final Project
## Zachary Wilkinson, Sydney Faranetta, Weronika Bigos, Runnan Wang, and Shilin Liu
### * please note that SydneyS6 and sydnar0 are in fact both Sydney; sorry for confusion
## https://github.com/werabigos/546-Project

Journeys is a web app for saving and sharing your trips. You can add stops and photos to a map, follow other people, and see their trips.

## Requirements
- Node.js 20.19 or newer
- MongoDB, running on your computer

## Setup
1. Download the project:
   ```
   git clone https://github.com/werabigos/546-Project.git
   cd 546-Project
   ```
2. Install the packages:
   ```
   npm install
   ```
3. Start MongoDB. The app connects to `mongodb://localhost:27017/` and uses the database `Journeys_CS546_Project`.
4. **(OPTIONAL)** Populate the database via the seed file (for testing purposes):
   ```
   node utils/seed.js
   ```
6. Start the app:
   ```
   npm start
   ```
7. Open http://localhost:3000 in your browser.

## How to use it

### Make an account
Click **Register** and pick a username and password. Your password needs:
- At least 8 characters
- One uppercase letter and one lowercase letter
- One number
- One special character
- No spaces

Then sign in.

### Create a journey
1. Go to your profile and click **Create a journey**.
2. Enter a start, destination and description. You can also add hashtags, separated by commas.
3. You can tag people you follow.
4. Click **Create Journey**.

### Add stops
1. Open your journey and click **Add MapPoint**.
2. Choose a photo if you have one. The app reads the place and time from the metadata of the photo if available.
3. If the photo does not have this information, enter it manually.
4. Click **Save Map Point**.

Click a stop on the map to see it, change it, or delete it.

### Edit or delete a journey
Open your journey and click **Edit Journey** or **Delete Journey**.

### Explore
- **Recommended:** popular trips from people you do not follow
- **Following:** trips from people you follow
- **Friends:** trips from people who follow you back

You can like and comment on journeys from their individual pages. You can also click a username to see that person's profile and follow them or view other journeys they've created.

### Filter
On the **Recommended** tab, you can show trips from the last 7 days, the last 30 days, or all time.

To search for trips, type a word in the search bar and click **Search**. Click **Filters** to narrow the results:
- **Location:** a start, destination, or stop
- **Hashtags:** one or more hashtags
- **Posted from / Posted until:** when the journey was posted
- **Minimum likes:** only trips with at least this many likes
- **Sort by:** most recent, most liked, or oldest

You can use filters with or without a search word. To go back to your feed, click **Recommended**, **Friends** or **Following**.
