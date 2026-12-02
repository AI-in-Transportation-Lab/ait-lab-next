# 3D model credits

Models for the home hero highway. Every file was downloaded from Poly Pizza (https://poly.pizza), which lists the
license of each model on its page, and checked against that page. Files were prepared with glTF-Transform and
meshoptimizer: transforms baked, vehicles rescaled to real dimensions (sedan 4.85 m, pickup 5.9 m, tractor-trailer
about 18.8 m), meshes joined into four material groups (paint, glass, trim, lights), textures resized to 128 to 512 px
WebP, meshopt compression. Foliage and rocks were recolored for Central Texas (live oak, Ashe juniper, limestone).
The semi trailer was lengthened and its rear axles moved. Nothing else was changed.

Total payload for the scene models: about 0.85 MB.

## CC-BY 3.0 (attribution required)

| File | Title | Author | License | Source |
| --- | --- | --- | --- | --- |
| pickup.glb | Mitsubishi L200 | Muhammad Reyhan | CC-BY 3.0 | https://poly.pizza/m/4qjS9tFhsJg |
| semi.glb | Cargo Truck | J-Toastie | CC-BY 3.0 | https://poly.pizza/m/Fy3WI3uXNQ |

License: https://creativecommons.org/licenses/by/3.0/

Credit line used on the site: "3D models: Mitsubishi L200 by Muhammad Reyhan, Cargo Truck by J-Toastie (CC BY 3.0, via Poly Pizza); Quaternius (CC0)."

## CC0 1.0 (credit not required, given anyway)

Author of all of these: Quaternius (https://quaternius.com). License: https://creativecommons.org/publicdomain/zero/1.0/

| File | Title | Source |
| --- | --- | --- |
| sedan.glb | Car | https://poly.pizza/m/Cz6yDaUcM9 |
| hatch.glb | Car | https://poly.pizza/m/unqqkULtRU |
| suv.glb | SUV | https://poly.pizza/m/xsMtZhBkxL |
| police.glb | Police Car | https://poly.pizza/m/BwwnUrWGmV |
| lamp-double.glb | Streetlight | https://poly.pizza/m/Wp6Eh4r9VX |
| lamp-single.glb | Streetlight | https://poly.pizza/m/Bq1Qj4DAre |
| oak-twisted.glb | Twisted Tree (recolored) | https://poly.pizza/m/GVTsMmuzv7 |
| oak-round.glb | Tree (recolored) | https://poly.pizza/m/qZtx0AHhcy |
| cedar-a.glb | Pine (recolored) | https://poly.pizza/m/igSu0cPoBz |
| cedar-b.glb | Pine (recolored) | https://poly.pizza/m/Zt62gceKXZ |
| scrub.glb | Bush (recolored) | https://poly.pizza/m/ooG6CkLyE8 |
| rock-large.glb | Rock Large (recolored) | https://poly.pizza/m/54jZKTAt5p |
| rock-medium.glb | Rock Medium (recolored) | https://poly.pizza/m/s1OJ3bBzqc |

## Built in code

The road surface, markings, median barrier, frontage roads, terrain, overpass, gantries, roadside buildings,
billboards, utility lines and fences are procedural geometry in `src/components/hero3d`. The sign faces are drawn
on a canvas; the Interstate shield follows the public-domain MUTCD geometry.
