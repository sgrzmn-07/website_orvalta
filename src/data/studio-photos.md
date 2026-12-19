# Design Studio garment photos

The studio shows each garment from a real photo, stored in `public/media/studio/`
as a greyscale shading map with a transparent background. Any colour is laid
over the map, so the folds and knit of the real shirt stay.

## Current photos (stock, free for commercial use)

| File | Source | Licence |
| --- | --- | --- |
| tee-front.webp, tee-back.webp | https://images.unsplash.com/photo-1651761179569-4ba2aa054997 | Unsplash License |
| polo-front.webp, polo-back.webp | https://images.unsplash.com/photo-1671438118097-479e63198629 | Unsplash License |

The Unsplash License (https://unsplash.com/license) allows commercial use
without attribution. The backgrounds were removed, and the back views were
made from the front photos by retouching the neckline, collar and placket.

## Using Orvalta's own photos

1. Photograph a white or light grey blank garment flat or on a ghost mannequin,
   front and back, straight on, in soft even light, at least 1500 px wide.
2. Remove the background so it is transparent (PNG).
3. Run `python3 scripts/studio/make_shading_map.py tee-front.png public/media/studio/tee-front.webp`.
4. In `src/data/studio.ts`, update `garmentPhotos`: `x, y, w, h` place the photo
   in the 400 x 480 viewBox (keep the photo's aspect ratio). Size it so the
   body is about 52 cm × `unitsPerCm` (4.6) units wide, centre the body on
   `cx` 200, and set `neckY` to the bottom of the neckline. Sleeve spots and
   polo tipping lines are in the same units.

## 3D model

`public/media/studio/tee-3d.glb` and `public/media/studio/polo-3d.glb` are the
free models from mint.gg:
https://mint.gg/free-3d-models/white-crew-neck-t-shirt and
https://mint.gg/free-3d-models/white-polo-shirt. They were made with AI
(Mint Modeler) and are released under CC0 1.0, so no credit is required.
Each was scaled to real size, given a grey shading map in place of its colour
texture (the studio adds the garment colour, knit and lighting in the browser)
and compressed; see `scripts/studio/make_3d_model.mjs`. The polo tipping on
the collar and cuffs is traced from the model in
`src/scripts/studio/three-view.ts`. Professionally made models (for example
from CLO, or bought with a commercial licence) or 3D scans of Orvalta's own
garments can replace these files later.
