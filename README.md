# Evelyn Pearl Tea Co.

A website for an Indianapolis social hosting and event-planning service. It includes public information, a client portal, a gallery, and an admin editor.

## Run locally

Serve the project over HTTP rather than opening the files directly. For example, with Node.js installed, run:

```sh
npx --yes http-server . -a 127.0.0.1 -p 8765 -c-1
```

Open `http://127.0.0.1:8765/`. Client account password hashing requires a secure browser context, such as localhost or HTTPS. Firebase admin authentication also requires an internet connection.

## Website pages

### Home (`index.html`)

- Displays the business introduction, tagline, and decorative artwork.
- Links to the other public pages, the client portal, and the contact form.
- Displays the shared location and social links in the footer.

### About (`about.html`)

- Describes the business, its Indianapolis service area, and the types of gatherings it plans.
- Provides the common navigation and contact link.

### Services (`services.html`)

- Lists itinerary planning, playlist curation, vendor connections, theme coordination, and photography coordination.
- Expands each service to show a description when its heading is selected.
- Allows the service titles and descriptions to be edited through the admin preview.

### Gallery (`gallery.html`)

- Displays the supplied gallery images and locally saved uploads marked for the global gallery.
- Switches between the global gallery and the signed-in client's personal gallery.
- Filters images and videos by year and month, with a control to clear the filters.
- Displays upload captions, dates, owners, ratings, and reviews when available; videos have playback controls.
- Lets a signed-in client delete their own uploads and post a one-to-five-star review.
- Displays standalone reviews and reviews attached to global uploads, and links to the portal for uploads.

### Contact / Booking (`book.html`)

- Collects a name, email, optional phone number, budget range, Indianapolis location, preferences, allergies, and special notes.
- Saves the request in the current browser and displays a confirmation.
- Makes locally saved requests available in the admin editor. The current admin list does not display the submitted do's and don'ts field.

### Client Portal (`portal.html`)

- Creates a browser-local client account with a name, email, and password of at least 12 characters; supports login and logout.
- Lets clients submit queries and view their previous queries and locally saved admin replies.
- Accepts PNG, JPEG, WebP, or GIF photos up to 15 MB, and MP4 or WebM videos up to 60 MB.
- Provides photo crop shapes, zoom, and positioning controls, plus video preview.
- Records a date and time, caption, and personal and/or global gallery selection. Global uploads can include a rating and review.
- Lists the client's uploads and allows the date to be changed or the upload to be deleted.

### Admin Portal (`admin.html`)

- Signs in with Firebase Authentication email and password, provides password reset, and signs out. The configured Firebase user UID must match the one in `firebase-config.js`.
- Opens directly at `admin.html`, or from a public page by pressing Ctrl+A followed by Ctrl+D while holding Ctrl.
- Previews the home, about, gallery, services, and booking pages. Text marked for editing can be changed in place; shared footer text is applied across supported pages.
- Replaces marked images with a PNG, JPEG, WebP, or GIF file up to 1 MB, or an HTTP(S) URL or supported relative path. Individual images can be restored.
- Resets all locally saved content edits.
- Lists and clears local booking requests, lists client queries and saves replies, and removes local global gallery submissions. Removing an upload removes it from all gallery selections.

## Storage and limitations

- Firebase is currently used only for admin authentication. Create or manage the admin user in Firebase Authentication and set its UID in `firebase-config.js`. The UID check is enforced by client-side code; it is not a substitute for server-side authorization or Firebase security rules for protected data.
- Client accounts, booking requests, queries, replies, reviews, and edited page content use browser local storage. Client sessions use session storage; uploaded media uses IndexedDB. These records are tied to the browser and site origin, are not synchronized between devices, and may be lost when browser data is cleared.
- Client authentication and the personal gallery are browser-local features, not secure server-backed accounts or private cloud storage. Anyone with access to the browser's stored data can inspect or modify it.
- Booking requests and queries are not emailed or sent to the business. Admin replies and gallery submissions are only visible in the same browser storage; the global gallery is not actually shared across visitors.
- Admin content edits do not change the source files or publish changes to other visitors. The social links are placeholders.
https://console.firebase.google.com/project/evelyn-pearl-tea-co/overview