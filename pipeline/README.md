# Map pipeline

These scripts turn open map data into the files in `../map`. You only need them if you want to rebuild the map. The game runs without them.

They're working scripts, not a polished tool: they run in order, save their results next to themselves, and are tuned for Karachi.

```bash
cd pipeline
pip install -r requirements.txt
```

Then download the 2005 and 2017 informal settlement layers from the [EO4SD-Urban dataset](https://energydata.info/dataset/84083217-3971-46e4-a489-bd0df3bcd397) and unzip them so you have:

```
pipeline/inf05/EO4SD_KARACHI_INFORMAL_2005.shp
pipeline/inf17/EO4SD_KARACHI_INFORMAL_2017.shp
```

| Run | What it does |
|---|---|
| `python 1_download.py` | Downloads Karachi's buildings, roads, water, land use and places from Overture Maps into `ov.db` |
| `python 2_footprints.py` | Fits a rectangle to each footprint and rasterises roads, land use and the settlement survey |
| `python 3_density.py` | Measures how dense and how small the buildings are around each point |
| `python 4_classify.py` | Works out districts, first building styles and floor counts |
| `python 5_base_maps.py` | Makes `coast.png`, `overview.png` and `meta.json`. It also **deletes and rewrites `../map/t`** with an older tile format, so carry on to the last step |
| `python 6_clean_and_bridge.py` | Removes stacked footprints, trims buildings out of the road, measures street widths and works out flyover ramps |
| `python 7_types_and_tiles.py` | Assigns the 50 building types and writes the final tiles to `../map/t` |

Step 7 has been checked against the shipped map: from the same intermediate files it produces all 162 tiles with identical contents. Steps 1 to 6 were run once to make this map and haven't been re-run since the scripts were renamed.

Positions are in metres from Mazar-e-Quaid (UTM zone 42N): x points east and z points south.
