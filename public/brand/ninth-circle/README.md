# Brand art for this club

**You probably don't need this folder.** Every swappable image is uploadable
from Administration → Branding, and an upload is stored in Firestore and served
from `/api/orgs/{orgId}/branding/{key}`. Nothing has to be committed.

This folder exists for the two things Admin cannot reach, and only if you add a
preset at `src/lib/clubs/<slug>.ts` pointing at them:

- **The hierarchy plate.** The rings, nameplates and stat bar are painted INTO
  the image and `<ChainOfCommand>` lays live text over them from measured
  coordinates, so the art has to be drawn to that exact template. Without it
  the Brotherhood page uses the stacked officer panel, which needs no art and
  works for any headcount — that is a perfectly good permanent answer.
- **The home page hero clip.** Video has no upload path (the pipeline is
  sharp, which decodes images). Drop an `.mp4` here and point the preset at it,
  or just upload gallery photos: the clip only shows when the gallery is empty.

Until a preset exists, the club renders the neutral placeholders in
`public/brand/_platform` and whatever has been uploaded from Admin.
