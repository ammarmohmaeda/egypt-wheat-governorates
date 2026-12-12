# Wheat spatial analysis — Egypt governorates

Standalone static site. No build step, no server, no data fetch: drop these three files in the root of a fresh repo, enable GitHub Pages on the default branch, done.

## Files

| File | Goes where | What it is |
|---|---|---|
| `index.html` | repo root | The whole page: Arabic RTL UI, Leaflet map, controls, statistics panel, methodology and source notes. |
| `data.js` | repo root | The data the page ships: 27 simplified governorate polygons (OCHA COD-AB ADM1), 11 seasons of wheat area, production and yield, the new-land share where the ministry publishes the split, and the Nubaria record as a separate flagged unit. 68 KB, sets `window.WHEAT_DATA`. |
| `stats.js` | repo root | Queen contiguity weights from shared boundary vertices, row standardisation, Moran's I, 999-permutation p-value, and LISA with conditional randomisation. Sets `window.WHEAT_STATS`. No dependencies. |

Optional, not needed by the page: `test_stats.js` and `test_page.js` are the checks I ran against the Python reference; they can be left out of the repo.

Leaflet is loaded from unpkg CDN (`leaflet@1.9.4`), so the page needs a network connection but no key.

## What it computes, in the browser

- Weights: queen contiguity from shared boundary vertices of the polygons as drawn, row-standardised. Two units are neighbours if they share at least one vertex.
- Global Moran's I on the selected indicator, with a two-sided permutation p-value: `p = (1 + #{|I_perm| >= |I_obs|}) / (1 + 999)`.
- Local Moran (LISA) per unit, with conditional randomisation: for each unit, the neighbour set is resampled from the other units, which is what makes the pseudo p-value meaningful under row standardisation.
- The permutation generator is seeded, so every visitor sees the same p-values.
- The panel prints n, the weight definition and the permutation count next to every statistic, because with 26 units those are part of reading the number.

## Display

- Choropleth uses quantile classes (five), with the breaks printed in the legend, because a linear ramp on yield put 24 of 26 units in one shade.
- The change-in-share view uses a diverging scale centred on zero.
- Units with no data for the selected season and indicator are drawn grey, with a "لا توجد بيانات" legend entry and a tooltip.
- A dashed country outline (OCHA ADM0) is drawn under the polygons as a static reference. There is no tiled basemap yet; the Sentinel-2 false-colour composite will be added as a single image overlay later.
- Map fitting uses fractional zoom (`zoomSnap: 0.25`) with `invalidateSize()` on load, on resize and via a ResizeObserver, otherwise Leaflet fits to a container that has not been laid out yet.

## Data handling rules baked into the page

- Units with no wheat row in a season are excluded from the weights and the statistic. They are not treated as zero. The Red Sea has no wheat row in any season and is grey.
- n is stated per season, because the ministry prints no Cairo row in 2021/22 and no North Sinai row in 2021/22 or 2022/23, which changes the weight structure.
- Nubaria is a separate reporting unit, not a governorate. It appears as a labelled marker and never enters the polygon statistics.
- The new-land share is only available from 2018/19 onward, because the CAPMAS mirror seasons carry no old/new land split. Selecting it for an earlier season says so instead of showing a blank map.

## Verified numbers (Python reference, same algorithm)

yield 2024/25: I = 0.257, p = 0.023 (two-sided, 999 permutations), n = 26. LISA p <= 0.05: Suez high-low, North Sinai low-low.
new-land share 2024/25: I = 0.340, p = 0.012, n = 26. LISA p <= 0.05: Aswan high-high, North Sinai high-high.
area 2024/25: I = 0.120, two-sided p = 0.405 — no evidence of clustering.
The browser reproduces these to the third decimal, with small differences in p from the different random draws (0.013 vs 0.023 for yield).

## Attribution

Wheat statistics: Ministry of Agriculture and Land Reclamation, Economic Affairs Sector, winter bulletin "نشرة الإحصاءات الزراعية — الجزء الأول (المحاصيل الشتوية)", Table 2, seasons 2018/19, 2021/22, 2022/23, 2023/24, 2024/25. Earlier seasons from CAPMAS, same variable.
Boundaries: OCHA COD-AB Egypt, CC BY-IGO, attributed to CAPMAS.
