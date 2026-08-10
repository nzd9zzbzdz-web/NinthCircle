# Media / Gallery photos

Drop image files in **this folder** and they appear on the public Media page
(`/<slug>/gallery`) and in the home page hero filmstrip automatically. No code
changes, no upload, no database.

The folder is named after the org slug on purpose: photos are per club, so a
deployment serving more than one never shows one club's wall on another's page.

- Supported: `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.avif`
- **Caption** comes from the file name: dashes and underscores become spaces.
  `sandy-shores-ride.jpg` → "sandy shores ride"
- **Order** is alphabetical. To control it, prefix a number:
  `01-club-photo.jpg`, `02-food-drive.jpg`. The number is stripped from the
  caption.
- **`_captions.json`** (optional) overrides both. Files listed under `order`
  come first, in that order, with the titles given; anything else in the folder
  follows, captioned from its filename:

```json
{
  "order": [
    { "file": "group-photo.png", "title": "The Crew" },
    { "file": "first-ride.png", "title": "The First Ride" }
  ]
}
```

Members can also upload photos from inside the portal; those are stored in
Firestore, need officer approval, and appear ahead of anything in this folder.

After adding files, commit and push. Hard-refresh the live site (Ctrl+Shift+R).
