const mapDiv = document.getElementById('map');
const editForm = document.getElementById('editMapPointForm');
const deletePoint = document.getElementById('deleteMapPoint');
const photoForm = document.getElementById("editPhotoForm");
const photosURL = () => `/journeys/${mapDiv.dataset.journeyId}/mapPoints/${selectedMapPoint._id}/photos`;
let selectedMapPoint;
let selectedPhoto;

const coverOf = (point) => point.photos.find((p) => p._id === point.coverPhoto) ?? point.photos[0];
const coverPhotoButton = document.getElementById("setCover");
if (coverPhotoButton) coverPhotoButton.addEventListener("click", () => {
    sendPhoto(`${photosURL()}/${selectedPhoto._id}/cover`, {method:"PATCH"})
});

const selectPhoto = (photo) => {
    selectedPhoto = photo;
    const preview = document.getElementById("photoPreview");
    // show preview if photo exists
    preview.hidden = !photo;
    if (photo) {
        preview.src = photo.imageURL;
        document.getElementById("photoCaption").textContent = photo.caption;
    } else {
        document.getElementById("photoCaption").textContent = "";
    }
    // show editable aspects of photo (caption)
    if (photoForm) {
        photoForm.hidden = !photo;
        photoForm.reset();
        if (photo) photoForm.elements.caption.value = photo.caption; else "";
    }
};

const sendPhoto = async (url, options) => {
    const res = await fetch(url, options);
    if (res.ok) return location.reload();
    document.getElementById("mapPointEditError").textContent = (await res.json()).error;
};

// show the selected map point's information and allow the user to edit or delete it
const showMapPoint = (point) => {
    selectedMapPoint = point;
    document.getElementById("mapPointDiv").hidden = false;
    const titleEl = document.getElementById("mapPointTitle");
    titleEl.textContent = point.description || "Map point";
    titleEl.focus();
    document.getElementById("mapPointInfo").textContent =
        `${point.coordinates.join(", ")} at ${point.timestamp}\n${point.description}`;
    document.getElementById("mapPointPhotos").replaceChildren(...point.photos.map((p) => {
        const img = document.createElement("img");
        img.src = p.imageURL;
        img.alt = p.caption || "a photo that hasn't been captioned";
        // click the photo to edit it
        img.addEventListener("click", () => selectPhoto(p));
        return img;
    }));
    selectPhoto(coverOf(point));

    if (editForm) {
        document.getElementById("mapPointEditError").textContent = "";
        editForm.elements.description.value = point.description;
        editForm.elements.latitude.value = point.coordinates[0];
        editForm.elements.longitude.value = point.coordinates[1];
        editForm.elements.timestamp.value = point.timestamp.replace(" ", "T");
    }
};


// send the changes, whether it's updating or deleting the map point
const updateMapPoint = async (method, body) => {
    const res = await fetch(`/journeys/${mapDiv.dataset.journeyId}/mapPoints/${selectedMapPoint._id}`, {
        method,
        headers: {"Content-Type": "application/json"},
        body: body && JSON.stringify(body)
    });
    if (res.ok) return location.reload();
    const result = await res.json();
    document.getElementById("mapPointEditError").textContent = result.error;
};

if (editForm) {
    editForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const {description, latitude, longitude, timestamp} = editForm.elements;
        updateMapPoint("PATCH", {
            description: description.value,
            coordinates: [Number(latitude.value), Number(longitude.value)],
            timestamp: timestamp.value
        })
    });
}

if (deletePoint) {
    deletePoint.addEventListener("click", () => {
        if (confirm("Delete this map point?")) updateMapPoint("DELETE");
    });
}

const makeTimelineItem = (point, map) => {
    const item = document.createElement("li");
    const timestamp = document.createElement("time");
    timestamp.textContent = new Date(point.timestamp).toLocaleString();
    const title = document.createElement("h3");
    title.textContent = point.description || "Unnamed stop";
    const place = document.createElement("p");
    place.textContent = point.coordinates.join(", ");
    const previews = point.photos.map((p) => {
        const img = document.createElement("img");
        img.src = p.imageURL;
        img.alt = p.caption || "uncaptioned photo";
        return img;
    });
    const viewStop = document.createElement("button");
    viewStop.type = "button";
    viewStop.textContent = "View Stop";
    viewStop.addEventListener("click", () => {
        map.panTo(point.coordinates);
        showMapPoint(point);
        document.getElementById("mapPointDiv").scrollIntoView({ behavior: "smooth" });
    })
    item.append(timestamp, title, place, ...previews, viewStop);
    return item;
};

const createMap = async () => {
    // get mapPoints from journeys.js
    const res = await fetch(`/journeys/${mapDiv.dataset.journeyId}/mapPoints`);
    if (!res.ok || res.redirected) return;
    const mapPoints = await res.json();

    // L refers to Leaflet
    if (mapPoints.length > 0) {
        const map = L.map(mapDiv).setView(mapPoints[0].coordinates, 13);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }).addTo(map);

        // get coordinates for map bounds/zoom amount
        // after sorting mapPoints by recency (least recent first)
        mapPoints.sort((p1, p2) => new Date(p1.timestamp) - new Date(p2.timestamp));
        // sort photos per map point as well
        mapPoints.forEach((p) => p.photos.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)));
        const coords = mapPoints.map((p) => p.coordinates);
        map.fitBounds(coords, {padding:[30,30]});

        // add mapPoints to the map
        for (const [index, point] of mapPoints.entries()) {
            const label = `Stop ${index + 1}: ${point.description || point.coordinates.join(", ")}`;
            const marker = L.marker(point.coordinates, { alt: label, title: label }).addTo(map);
            if (point.photos.length !== 0) {
                marker.setIcon(L.icon({
                    iconUrl: coverOf(point).imageURL,
                    iconSize: [50,50], // force it to be small
                    iconAnchor: [25,25], // photo spaced from coordinate
                    popupAnchor: [0,-25], // popup above the photo
                    tooltipAnchor: [0,-25],
                    className: "photo-marker"
                }));
            }
            // make all markers clickable
            marker.on("click", () => showMapPoint(point));

            // mark the first point as the starting point
            if (point === mapPoints[0]) {
                marker.bindTooltip("Start", {permanent:true, direction:"top"});
            }
            // add the photo caption if it exists, else use the point description
            // DON'T let users type HTML in here
            const popup = document.createElement("span");
            popup.textContent = point.description || coverOf(point)?.caption || "";
            if (popup.textContent) marker.bindPopup(popup).openPopup();
        }
        // make timeline items
        document.getElementById("timeline").replaceChildren(...mapPoints.map((point) => makeTimelineItem(point, map)));
        
        // connect points with cool red string path
        L.polyline(coords, {color: 'red'}).addTo(map);
    }
};

if (mapDiv) createMap();

if (photoForm) {
    photoForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const {caption, timestamp} = photoForm.elements;
        sendPhoto(`${photosURL()}/${selectedPhoto._id}`, {
            method: "PATCH",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({caption:caption.value, timestamp: timestamp.value || undefined})
        });
    });
}

const deletePhoto = document.getElementById("deletePhoto");
const addPhotosForm = document.getElementById("addPhotosForm");
if (deletePhoto) deletePhoto.addEventListener("click", () => {
    if (confirm("Delete selected photo?")) sendPhoto(`${photosURL()}/${selectedPhoto._id}`, {method:"DELETE"});
});
if (addPhotosForm) addPhotosForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendPhoto(photosURL(), {method:"POST", body: new FormData(event.target)});
});