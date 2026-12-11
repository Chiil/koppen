# Climate zones of the world

An interactive Köppen-Geiger climate map for secondary school students, in English and Dutch. Students can compare
the observed climate zones with those of two global storm-resolving climate models (ICON and IFS-FESOM), click
anywhere on land to see the temperature and precipitation over the year, and follow the decision tree that gives
the climate zone.

**Website:** https://chiil.github.io/koppen/

This repository only holds the published site. It is generated from the `koppen_website` folder of
[nextGEMS_paper](https://github.com/Chiil/nextGEMS_paper) with `prepare_data.py` and `publish.sh`: make changes there,
not here.

## Sources

- Paper: van Heerwaarden, Veerman, et al., *Evaluating local climate in global storm-resolving models with the
  Köppen-Geiger classification*, submitted, [arXiv:2604.25447](https://arxiv.org/abs/2604.25447).
- Observations: Beck et al., *Scientific Data* 10, 724 (2023) (CC BY 4.0).
- All maps and charts show the average climate of 1991-2020, for the observations and for the models.
- Models: ICON and IFS-FESOM of the nextGEMS project and Destination Earth.
- Borders: Natural Earth (public domain).
- Towns: GeoNames (CC BY 4.0).
- Map: Leaflet; charts: Chart.js.

## Copyright

© 2026 Wageningen University & Research. Made by Chiel van Heerwaarden. The data sources above keep their own licences.
