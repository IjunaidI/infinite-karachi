# Infinite Karachi

How do you fit 1.6 million Karachi buildings in a browser tab?

**[Play it here](https://infinite-karachi.vercel.app)** · [Watch the video](docs/media/infinite-karachi.mp4) · [How it works](#how-it-works) · [Run it yourself](#run-it-yourself)

<p align="center">
  <a href="docs/media/infinite-karachi.mp4"><img src="docs/media/preview.webp" width="400" alt="Preview: Karachi's street map turns into a 3D city, buildings assemble from coloured cubes, and a small white hatchback flies through it"></a>
  <br><sub>The full video is 42 seconds, with sound: <a href="docs/media/infinite-karachi.mp4">infinite-karachi.mp4</a></sub>
</p>

I was experimenting with wave function collapse and wanted to try it on a real city. This takes Karachi's actual streets and building footprints, builds the city around you as you move, and lets you fly through it in a small hatchback with a ceiling fan for a rotor.

There are no 3D model files. The buildings, vehicles and trees are all made in code.

| | | | |
|:---:|:---:|:---:|:---:|
| ![I.I. Chundrigar Road at sunset](docs/media/chundrigar.jpg) | ![Rooftops and water tanks in Orangi](docs/media/orangi.jpg) | ![Flying under a flyover on Shahrah-e-Faisal](docs/media/flyover.jpg) | ![Lights reflected in a wet road at night](docs/media/monsoon.jpg) |
| I.I. Chundrigar Road | Orangi | Shahrah-e-Faisal | Monsoon night |

<sub>The video and some screenshots come from a separate film build with scripted cameras. The glowing map and coloured cubes were made for that and aren't in the game.</sub>

## What you can do

- **Fly the real map**, from Clifton to Orangi, or tap anywhere on the city map to jump there
- **Deliver biryani** against the clock
- **Land on roofs** and fly under flyovers
- **Change the time and weather**, including sunset, night and monsoon
- **Build a muhalla** and watch the solver put it together step by step
- **Endless remix**, where the streets are made up too

### Controls

| Key | Action |
|---|---|
| `W` `S` | Faster, slower |
| `A` `D` | Steer |
| `Space` | Climb |
| `Shift` | Descend and land |
| `E` | Nitro |
| `Q` | Pressure horn |
| `V` | Change camera |
| `M` | Map |
| `J` | Start or end a delivery |
| `T` | Change the time of day |
| `H` | Hide the buttons, for screenshots |
| Drag | Look around |

Arrow keys, gamepads and touch controls work too.

## How it works

### Buildings solve themselves

Wave function collapse sounds like physics, but it's closer to Sudoku. A building is split into cells of about 4 m, and each cell starts as any of 20 possible pieces: a shopfront, a balcony, a flat, stairs, a water tank and so on. Picking one piece rules out options for the cells around it. A shopfront needs open space in front. Stairs have to carry on up to the roof. When every cell has one option left, the building is done. If it hits a dead end, it starts again.

<p align="center"><img src="docs/media/solver.jpg" width="360" alt="Coloured cubes marking undecided cells while buildings settle into place"></p>

Most buildings are made this way. Places like petrol pumps, churches and mills have their own recipes, and so do landmarks like Mazar-e-Quaid.

### Only the nearby city exists

The city is split into 192 m blocks. Web workers build the blocks around you, nearest first, and the game drops the ones you leave behind. Random choices are tied to location, so a building looks the same when you come back.

```mermaid
flowchart LR
  A[Open map data] -->|pipeline, run once| B[162 map tiles]
  B --> C[Web workers build nearby blocks]
  C --> D[Walls and props drawn in batches]
  C --> E[City height map]
  E --> F[Shadows, sunbeams, wet-road reflections]
  D --> G[Your screen]
  F --> G
```

### One height map for the light

The graphics card sweeps a height map of the nearby city towards the sun and doubles its reach with each pass: 2 m, 4 m, 8 m, up to about 1 km. After that, any wall or road can find out if it's in shade with a quick lookup. Sunbeams and the darkness in narrow lanes use the same height map, and wet-road reflections fall back on it.

### Drawing less

- Walls are flat panels with textures painted in code, and the rooms behind the windows are an illusion.
- Water tanks, railings, people and traffic are drawn in batches.
- At high quality, the game draws a bit under half the pixels and rebuilds the rest from earlier frames. Traffic stores its speed and direction in each pixel, so moving vehicles don't leave trails.
- Traffic isn't simulated. Each vehicle's position comes from the clock.

## What's real and what isn't

| Real, from map data | Estimated |
|---|---|
| Streets, water and coastline | Most building heights |
| About 1.6 million building footprints, simplified to rectangles | Most building types (50 in total) |
| Where flyovers and footbridges are | How high bridges are |
| Surveyed informal settlements in the south and east | Informal settlements elsewhere |

The ground is flat for now, so Karachi's hills are missing. Traffic, people and shop signs are made up.

## Run it yourself

There's no build step. Clone it and start any static web server in the folder:

```bash
git clone https://github.com/IjunaidI/infinite-karachi.git
cd infinite-karachi
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` directly won't work, because browsers block modules and workers on local files.

To host it, upload the folder to any static host. `vercel.json` has the caching rules for Vercel.

If it runs slowly, lower the picture quality under **Look**. Each lighting effect has its own switch there too.

## What's in here

| Path | What it is |
|---|---|
| `js/wfc.js` | The wave function collapse solver |
| `js/blocks.js` | The 20 pieces, their rules and the building styles |
| `js/types.js` | The 50 building types |
| `js/real.js` | Turns map tiles into streets, bridges and buildings |
| `js/world.js`, `js/gen.worker.js` | Loads and drops blocks around you |
| `js/light.js` | The height map, shadows and lane shading |
| `js/post.js` | Corner shading, sunbeams, reflections and upscaling |
| `js/render.js` | Materials, sky, sea and time of day |
| `js/car.js`, `js/life.js` | The car, traffic, people, kites and rain |
| `js/main.js` | Flying, cameras, menus and deliveries |
| `map/` | The prepared map, about 24 MB |
| `pipeline/` | The Python scripts that made the map |

## Credits

- The idea came from [Wawa Sensei's video on wave function collapse](https://www.youtube.com/watch?v=dUgVoS1NYws).
- Built with [Three.js](https://threejs.org) (MIT licence).
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and [Overture Maps](https://docs.overturemaps.org/attribution/), with footprints from Google Open Buildings and Microsoft.
- Informal settlement survey: [ESA EO4SD-Urban, World Bank](https://energydata.info/dataset/84083217-3971-46e4-a489-bd0df3bcd397), CC BY 4.0.

The files in `map/` are shared under the [Open Database License](map/LICENSE.md).
