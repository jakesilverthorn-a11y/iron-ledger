Builds `src/body3d.json`, the skinned body used by `src/figure3d.js`.
Source: MakeHuman base mesh, rig and targets (https://github.com/makehumancommunity/makehuman, assets released under CC0).
Put `base.obj`, `default.mhskel`, `default_weights.mhw`, `caucasian-male-young.target` and `universal-male-young-maxmuscle-averageweight.target` in `mh/`,
a checkout of the repo's `makehuman/data/targets` in `mhr/`, then run `build_body.py` and `export.py` (needs numpy, scipy, trimesh, fast-simplification).
