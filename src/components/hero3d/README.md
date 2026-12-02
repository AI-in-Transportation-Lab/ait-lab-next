# hero3d

The home hero highway: I-35 through San Marcos, Texas, at night and by day. Desktop only, loaded on the first
interaction (see `hero-scene-lazy.tsx`). The page side is `src/components/home/hero-sequence.tsx` (pinned scroll
story, native scrolling, no snapping).

## Modules and seams

| Module | Owns | Swap or extend here |
|---|---|---|
| `hero-scene-lazy.tsx` | Poster (night and day `<picture>`s, switched in CSS by the `html.dark` class), load policy | Poster paths |
| `hero-scene-3d.tsx` | Canvas, WebGL check, quality, ready gate, post-processing (bloom and vignette ease out by day) | |
| `scene.tsx` | `HeroWorld`: one up-front model load, then the modules below | Add or remove a module here |
| `camera-path.ts`, `camera-rig.tsx` | Camera path and rig | `GANTRY_Z`, `CAM_X`, `CAM_Y` |
| `atmosphere.tsx`, `day.tsx` | Sky dome, fog, lights for night and day. `useDay()` is a ref, 0 night to 1 day, eased about 600 ms from the `html` class | Lighting values |
| `lanes.ts` | The cross-section in meters (lanes, shoulders, frontage road), lane centers and speeds, lamp spacing | Lane geometry |
| `road-scene.tsx` | Pavement, MUTCD markings, median barrier, lamps, gantries | The road |
| `road-geometry.ts`, `surface-textures.ts` | Segmented strips and extrusions, canvas asphalt, grass and concrete | |
| `terrain.ts`, `noise.ts` | Ground height and color (ditch, frontage berm, rolling prairie, western hills, limestone cut) | The land |
| `environment.tsx`, `scatter.ts` | Ground mesh, lamp pools and glows, far town lights, trees, brush and rocks | Vegetation |
| `layout.ts`, `roadside.tsx`, `builder.ts` | Buildings, gas canopies, billboards, utility lines, fences, the overpass | Roadside list |
| `vehicles.ts`, `traffic-system.tsx`, `traffic-sim.ts` | The fleet (dimensions, paint), instanced vehicles, lights, the lane simulation | Swap models in `VEHICLES` |
| `env-map.ts` | Small day and night reflection maps for the paint and glass | |
| `props.tsx`, `models.tsx` | Instanced GLB props, shared loading helpers | |
| `gantries.tsx`, `signs.ts` | Gantries (`GANTRIES` list of panels) and the I-35 sign faces drawn on a canvas (`SIGNS`) | Add a sign: add a `SignDef`, add a panel |

Anything that reads `useDay()` lerps itself; new materials should do the same (mutate inside a module-level helper
called from `useFrame`, the React compiler lint rejects mutating memoized values inline).

## Coordinates (meters)

- The road runs along **z**, the camera travels toward **-z** (north). `ROAD_Z0 = 130` to `ROAD_Z1 = -1150`.
- Median barrier at x = 0 (single slope, 42 in). Northbound carriageway on **+x**: inside shoulder 1.22 m, three
  3.66 m lanes (centers 3.35, 7.01, 10.67), outside shoulder 3.05 m, pavement edge at 15.55. Southbound mirrors it.
- One-way frontage roads, two 3.5 m lanes, x = 27.6 to 34.6 (mirrored), a grass ditch between them and the main lanes.
- Camera x = 5.4 (over the line between lanes 1 and 2), y = 4.75, looking along -z with a slight lean to +x.
  Waypoints (one per chapter) are 40 m before each gantry: z = 65, -65, -195, -325. Gantries at z = 25, -105, -235,
  -365: posts outside the shoulders on footings, truss at y 6.65 to 7.55, panels centered at y 9.75.
- Overpass at z = -192 (deck 8.7 m above the road, ramps on embankments). Median lamps every 60 m on pedestals.
- Everything bends with distance in the vertex shader (`bend.ts`, view-space), so keep geometry straight and cut
  long strips into short segments (`SEG` in `road-geometry.ts`).
- Fog is a day or night value set in `atmosphere.tsx`. Traffic is recycled only off screen (`traffic-sim.ts`).
- Models are in `public/models` (credits and licenses in `LICENSE.md`). Vehicles are prepared offline: real size,
  front toward +z, four material groups (body, glass, trim, lights).
- The posters in `public/images/hero` are screenshots of this scene at progress 0 (`?h3d` forces the 3D scene).
  Regenerate all four when the scene changes (night and day, desktop 1920x1080 and mobile 750x1200, each under
  150 KB).
