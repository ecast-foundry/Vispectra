# Sources of the public files

Every file in a `public/` folder (`examples/<technique>/public/`) comes from a public dataset under an open
licence. The contents are untouched; only the file names were changed
(no spaces, commas or `#`), so that they are easy to use from a shell.
The original name is listed for each file.

The licences allow redistribution. CC BY 4.0 asks for credit: cite the
dataset below when you use a file, in Vispectra or elsewhere. CC0 asks for
nothing, but the authors are listed anyway.

Files over ~1.2 MB are not in git. `node examples/tools/fetch_large.mjs`
downloads them into `examples/<technique>/public/_large/` (ignored by git).

## Files in git

| File | Original name | Dataset | Licence |
|---|---|---|---|
| `uv-vis/public/mb_kinetics_one_file_per_time/UVVis_SMA_NEGERI_1_LABO_A_1_{0,30,60,90,120}min.txt` | same | [1] | CC BY 4.0 |
| `uv-vis/public/dye_PCD1_on_TiO2.txt` | `UV-Vis, PCD1, TiO2.txt` | [2] | CC BY 4.0 |
| `uv-vis/public/dye_PCD1_in_THF.txt` | `UV-Vis, PCD1, THF.txt` | [2] | CC BY 4.0 |
| `uv-vis/public/diesel_DE80_digits_in_header.csv` | `Diesel_DE_80_1.csv` | [3] | CC BY 4.0 |
| `uv-vis/public/aunp_lipids_old_mac_line_endings.txt` | `UV-Visible spectra (Figure 2a).txt` | [4] | CC BY 4.0 |
| `fluorescence/public/cary_eclipse_stern_volmer_quench.csv` | `220810 PKS SVQuench.csv` | [5] | CC BY 4.0 |
| `fluorescence/public/cary_eclipse_stern_volmer_series.csv` | `220809 PKS SVQuench.csv` | [5] | CC BY 4.0 |
| `xps/public/xps_TiO2_300C_Ti2p_O1s.xlsx` | `XPS_TiO2-300_figS3.xlsx` | [22] | CC BY 4.0 |
| `xps/public/xps_TiO2_C3N4_300C_Ti2p_O1s_C1s_N1s.xlsx` | `XPS_TiO2-C3N4-300_figS3.xlsx` | [22] | CC BY 4.0 |
| `xps/public/casaxps_SnS_300C_sample03.vms` | `sample03.vms` | [26] | CC BY 4.0 |
| `uv-vis/public/quenchers_uv_xy_pairs.csv` | `PKS-SVQuench UV.csv` | [5] | CC BY 4.0 |
| `uv-vis/public/titration_Gprotein_GDP.csv` | `TBONTBdatasets.xlsx`, set A | [25] | CC BY 4.0 |
| `fluorescence/public/pl_vs_temperature_Cs2NaCrF6/Cs2NaCrF6_VTPL_{4…300}K.csv` | same | [6] | CC BY 4.0 |
| `reflectance/public/drs_TiO2_300C_no_header_eu.csv` | `DRS_TiO2_annealed_at_300_oC.csv` | [7] | CC BY 4.0 |
| `reflectance/public/drs_C3N4_bulk_eu.csv` | `DRS_C3N4_bulk_from_urea_600_oC.csv` | [7] | CC BY 4.0 |
| `reflectance/public/drs_TiO2_C3N4_300C_eu.csv` | `DRS_TiO2_C3N4_composite_annealed_at_300_oC.csv` | [7] | CC BY 4.0 |
| `reflectance/public/soils_vswir_350-2500nm.csv` | `VSWIR_reflectance.csv` | [8] | CC BY 4.0 |
| `reflectance/public/drs_CuCHA_wavenumber_xy_pairs.txt` | `Figure-02-03.txt` | [9] | CC BY 4.0 |
| `raman/public/NiOH2_raw_with_rayleigh.txt` | `Raman/RAW DATA/Ni(OH)2.txt` | [10] | CC BY 4.0 |
| `raman/public/minerals_grain_size_60_spectra.csv` | `spectra_raman_grainsize.csv` | [11] | CC BY 4.0 |
| `raman/public/minerals_grain_size_metadata.csv` | `metadata_raman_grainsize.csv` | [11] | CC BY 4.0 |
| `raman/public/plants_spectra_in_rows.csv` | `AllSpectraRaw.csv` | [12] | CC BY 4.0 |
| `ftir/public/diesel_additive_transmittance_pct.csv` | `DIA280126    T%.CSV` | [3] | CC BY 4.0 |
| `ftir/public/plasticulture_film_aging_triplicates.csv` | `ESR06_17.csv` | [13] | CC BY 4.0 |
| `ftir/public/omnic_atr_calcite.spa`, `.csv` | `ATR/Calcite spar_Brazil.SPA`, `.CSV` | [21] | CC BY 4.0 |
| `ftir/public/omnic_atr_gypsum.spa`, `.csv` | `ATR/Gypsum_Dead Sea_Israel.SPA`, `.CSV` | [21] | CC BY 4.0 |
| `ftir/public/omnic_transmission_amber.spa`, `.csv` | `Transmission/Amber_Lithuania.SPA`, `.CSV` | [21] | CC BY 4.0 |
| `xrd/public/CdO.xy` | same | [14] | CC BY 4.0 |
| `xrd/public/GCN_CdO_In2O3_weak.xy` | `GCN CdO In2O3.xy` | [14] | CC BY 4.0 |
| `xrd/public/rigaku_miniflex_CdO_In2O3.asc` | `CdO-In2O3.asc` | [14] | CC BY 4.0 |
| `xrd/public/panalytical_PtPd_scan_points.csv` | `JZJ170303-1.csv` | [15] | CC0 |
| `electrochemistry/public/chi660e_eis_NiOH2.txt` | `EIS/Ni(OH)2 EIS.txt` | [10] | CC BY 4.0 |
| `electrochemistry/public/cv_PCD2_THF.txt` | `CV PCD2_THF_no std.txt` | [2] | CC BY 4.0 |
| `electrochemistry/public/chi760e_oer_lsv_{1,2,3,4}.csv` | `sample-{1,2,3,4}.csv` | [24] | CC BY 4.0 |
| `edge-cases/public/biochar_raman_band_fits_text_columns.csv` | `2 band deconvolution.csv` | [16] | CC BY 4.0 |
| `edge-cases/public/nanoruler_calibration_points.txt` | `calibration curve (Figure 3b).txt` | [4] | CC BY 4.0 |
| `nmr/public/bruker_1h_pig_blood_ntuples_dif.dx` | `Sample-blood-160.dx` | [19] | CC BY 4.0 |
| `mass-spec/public/ei_hrms_library_356_peak_tables.jdx` | `ChromChem_USC_EIQTOF_library_JCAMP.jdx` | [20] | CC BY 4.0 |

## Files fetched by `fetch_large.mjs`

| Folder in `_large/` | Dataset | Licence |
|---|---|---|
| `reflectance/public/_large/oldhamite_enstatite_mixtures/` (13 files, ~1.2 MB each; `#` removed from the names) | [17] | CC BY 4.0 |
| `uv-vis/public/_large/cspbbr3/` (zip, 3 MB; two CSV files of 5.4 and 4.1 MB inside) | [18] | CC0 |
| `electrochemistry/public/_large/tempo/MC-TEMPO_CV.csv` (5.5 MB; no header, three columns per cycle: set E, current, measured E) | [23] | CC BY 4.0 |

## Instrument binary files (`spc/`, `opus/`, `shimadzu/`)

Galactic/GRAMS SPC files as instruments and their programs write them,
to test the SPC reader (`src/formats/spc.js`, `tests/formats/spc.test.js`).
They come from the test data of open-source SPC readers, under their
licences; only the names were changed. The two `.reference.txt` files are
those readers' text output of the same files.

| File | Original name | From | Licence |
|---|---|---|---|
| `spc/renishaw_wire_raman.spc` | `raman-caco3.spc` | [cheminfo/spc-parser](https://github.com/cheminfo/spc-parser) (given by its owner) | MIT |
| `spc/renishaw_wire_raman_36_spectra.spc` | `raman-sion.spc` | cheminfo/spc-parser (given by its owner) | MIT |
| `spc/thermo_omnic_raman_sulfate.spc` | `NDR0002.SPC` | cheminfo/spc-parser (given by its owner) | MIT |
| `spc/agilent_resolutionpro_ftir.spc` | `resolutionPro.spc` | cheminfo/spc-parser (given by its owner) | MIT |
| `spc/horiba_labram_raman.spc` | `LabRam-2.spc` | cheminfo/spc-parser, from [r-hyperspec/hySpc.read.spc](https://github.com/r-hyperspec/hySpc.read.spc) | MIT |
| `spc/witec_raman_3_spectra.spc` | `Witec_timeseries3x.spc` | cheminfo/spc-parser, from r-hyperspec/hySpc.read.spc | MIT |
| `spc/andor_counts_nm.spc`, `.reference.txt` | `CAthickyellow_try4_18.spc` | [hhaensel/SPCSpectra.jl](https://github.com/hhaensel/SPCSpectra.jl), from [rohanisaac/spc](https://github.com/rohanisaac/spc) | MIT / GPL-3.0 |
| `spc/old_format_raman.spc`, `.reference.txt` | `DOERNER.spc` | hhaensel/SPCSpectra.jl, from rohanisaac/spc | MIT / GPL-3.0 |

Bruker OPUS files, to test the OPUS reader (`src/formats/opus.js`,
`tests/formats/opus.test.js`), from the test data of
[spectral-cockpit/opusreader2](https://github.com/spectral-cockpit/opusreader2)
(MIT, © the opusreader2 authors); only the names were changed.

| File | Original name | Instrument, spectrum |
|---|---|---|
| `opus/tensor2_soil_reflectance.0` | `test_spectra.0` | TENSOR II, soil, reflectance (MIR) |
| `opus/tensor27_absorbance.0` | `issue81_A1.1.0` | Tensor 27 (HTS-XT), absorbance (MIR) |
| `opus/tango_nir_milk_powder.001` | `MMP_2107_Test1.001` | Tango, milk powder, absorbance (NIR) with OPUS's stray-light correction |
| `opus/alpha_drift_soil_two_absorbances.1` | `BF_lo_01_soil_cal.1` | Alpha (DRIFT), soil, two absorbances: as measured and after OPUS's atmospheric compensation |

Shimadzu UV-Vis files, to test the Shimadzu reader (`src/formats/shimadzu.js`,
`src/formats/cfb.js`, `tests/formats/shimadzu.test.js`). Only the names
were changed.

| File | Original name | What it is | From | Licence |
|---|---|---|---|---|
| `shimadzu/uvprobe_uv2600_hcho_dnph.spc` | `uvprobe-ole.spc` | UVProbe 2.62, UV-2600, absorbance | [cheminfo/spc-parser](https://github.com/cheminfo/spc-parser) | MIT |
| `shimadzu/uvprobe_uv2600_hcho_dnph.reference.txt` | `uvprobe-reference.txt` | the text UVProbe exported for the same spectrum | cheminfo/spc-parser | MIT |
| `shimadzu/instrument_hcho_dnph.spc` | `uvprobe-flat.spc` | the same spectrum, in the instrument's own `.spc` | cheminfo/spc-parser | MIT |
| `shimadzu/uvprobe_uv2600_labeled_dna.spc`, `.csv` | `UV-2600_labeled_DNA.spc`, `.csv` | UV-2600, absorbance; the CSV is hySpc's reading of it | [r-hyperspec/hySpc.read.spc](https://github.com/r-hyperspec/hySpc.read.spc) | MIT |
| `shimadzu/instrument_absorbance_mode3.spc` | `F80A20-1.SPC` | instrument's own `.spc`, absorbance | r-hyperspec/hySpc.read.spc | MIT |
| `shimadzu/uvprobe_reflectance_dpvc.spc` | `UV-Vis-NIR_dPVC.spc` | UVProbe 2.71, UV-Vis-NIR reflectance (%R) | [figshare 30231052](https://doi.org/10.6084/m9.figshare.30231052), *Recycling of Polyolefins Using Recycled PVC under Sunlight*, by its authors | CC BY 4.0 |
| `shimadzu/uvprobe_kinetics_550nm.kin` | `kin01.kin` | UVProbe Kinetics, absorbance at 550 nm against time | [KarritPrimorph/Eleana](https://github.com/KarritPrimorph/Eleana) | LGPL-3.0 |

## Datasets

1. Raditya, D. (2026). *Raw UV-Vis Spectroscopy Data for Methylene Blue Degradation Using MOF/ZnO Composite Membranes*. Mendeley Data. [doi:10.17632/4d7mkzmbvh.1](https://doi.org/10.17632/4d7mkzmbvh.1)
2. D'Amico, F.; Bartolini, M.; Coppola, C. et al. (2026). *Experimental data for "D–A–π–A Fused Pentacyclic Organic Dyes as Sensitizers for Dye-Sensitized Solar Cells Operating Under Low-Light Conditions"*. Zenodo. [doi:10.5281/zenodo.21393181](https://doi.org/10.5281/zenodo.21393181)
3. Ielo, I. (2026). *UV-Vis and IR spectra*. Zenodo. [doi:10.5281/zenodo.18937885](https://doi.org/10.5281/zenodo.18937885)
4. Caselli, L.; Ridolfi, A.; Cardellini, J. et al. (2021). *A plasmon-based nanoruler to probe the mechanical properties of synthetic and biogenic nanosized lipid vesicles* (data). Zenodo. [zenodo.org/records/6479234](https://zenodo.org/records/6479234)
5. Zhang, Y.; Sahoo, P. K.; Ren, P. et al. (2023). *Transition metal-free approach for late-stage benzylic C(sp3)–H etherifications and esterifications* (data). Zenodo. [doi:10.5281/zenodo.7684265](https://doi.org/10.5281/zenodo.7684265)
6. Tzanetopoulos, E.; Gamelin, D. (2020). *A Versatile Method for Synthesizing Colloidal Cr³⁺-Based Fluoride Nanocrystals: Near-IR-Emitting Cs₂NaCrF₆, Na₃CrF₆, and Yb³⁺-Doped Cs₂NaCrF₆* (data). Zenodo. [doi:10.5281/zenodo.17346136](https://doi.org/10.5281/zenodo.17346136)
7. Kuzhir, P.; Maltanava, H.; Belko, N. (2025). *Diffuse reflectance spectra for titanium dioxide, graphitic carbon nitride, and their composites*. Zenodo. [doi:10.5281/zenodo.14608640](https://doi.org/10.5281/zenodo.14608640)
8. Sadrian, M. R.; Calvin, W. M. (2022). *Spectral Measurements of Parent Soils from Globally Important Dust Aerosol Entrainment Regions*. Zenodo. [doi:10.5281/zenodo.6841789](https://doi.org/10.5281/zenodo.6841789)
9. Khaleghi Abasabadi, R.; Janssens, T. V. W.; Bordiga, S. et al. (2025). *Probing the effect of the Si/Al ratio in Cu-CHA zeolite catalysts on SO₂ exposure: in situ DR UV-vis spectroscopy and deactivation measurements*. Zenodo. [doi:10.5281/zenodo.15489308](https://doi.org/10.5281/zenodo.15489308)
10. Abd El-salam, M. E. (2026). *Experimental Electrochemical and Spectroscopic Dataset of Ni(OH)₂ material for Energy Storage Applications*. Zenodo. [doi:10.5281/zenodo.24040977](https://doi.org/10.5281/zenodo.24040977)
11. Breitenfeld, L. B.; Dyar, M. D.; Sklute, E. C. et al. (2024). *Effect of Particle Size on Raman Signal Strength of Silicate Minerals* (dataset). Zenodo. [doi:10.5281/zenodo.11246682](https://doi.org/10.5281/zenodo.11246682)
12. Rodriguez, A.; Barbero Barcenilla, B.; Hall, E. et al. (2026). *Dataset for: Raman spectroscopy as a tool for assessing plant growth in space and on lunar regolith simulants*. Zenodo. [doi:10.5281/zenodo.18985147](https://doi.org/10.5281/zenodo.18985147)
13. Cugler Moreira, A. C.; Fabrizi, A.; Wilken, F. et al. (2024). *UV light and abrasion's role in degrading plasticulture films*. Zenodo. [doi:10.5281/zenodo.14417456](https://doi.org/10.5281/zenodo.14417456)
14. Dahiya, H.; Dahiya, B.; Sabarwal, S. (2026). *Raw powder X-ray diffraction (XRD) data for GCN, CdO, In₂O₃, CdO-In₂O₃, CdO-In₂O₃-GCN*. Zenodo. [doi:10.5281/zenodo.18522088](https://doi.org/10.5281/zenodo.18522088)
15. Jin, Z.; Xiao, H.; Zhou, W. et al. (2017). *Data from: Synthesis and hydrogenation application of Pt–Pd bimetallic nanocatalysts stabilized by macrocycle-modified dendrimer*. Dryad. [doi:10.5061/dryad.7j4t8](https://doi.org/10.5061/dryad.7j4t8)
16. Lis, G.; Drobniak, A.; Mastalerz, M. (2026). *Raman Spectroscopy and Reflectance as Probes for Structural Evolution of Biochar*. Zenodo. [doi:10.5281/zenodo.18221431](https://doi.org/10.5281/zenodo.18221431)
17. Markus, K.; Arnold, G.; Moroz, L. et al. (2024). *Reflectance spectra of oldhamite and mixtures of oldhamite and enstatite*. Zenodo. [doi:10.5281/zenodo.15174002](https://doi.org/10.5281/zenodo.15174002)
18. Dahl, J. C.; Wang, X.; Chan, E. M. et al. (2020). *High-throughput Synthesis and Transformations of CsPbBr nanocrystals characterized by UV-Vis Absorption and Fluorescence*. Dryad. [doi:10.6078/D1XT4F](https://doi.org/10.6078/D1XT4F)
19. Schokker, D.; Vervoort, J.; Jansman, A.; te Pas, M. (2020). *Fecal and Blood Metabolites of Pigs*. Zenodo. [doi:10.5281/zenodo.4043154](https://doi.org/10.5281/zenodo.4043154)
20. Castro, V.; Quintana, J. B.; López-Vázquez, J.; Carro, N.; Cobas, J.; Bilbao, D. et al. (2021). *EI-HRMS library of spectra aquired on a GC-QTOF. Available in Agilent PCDL and JCAMP formats*. Zenodo. [doi:10.5281/zenodo.5647960](https://doi.org/10.5281/zenodo.5647960)
21. Toffolo, M. (2024). *FTIR spectral library of the major components of archaeological sediments*. Zenodo. [doi:10.5281/zenodo.14170891](https://doi.org/10.5281/zenodo.14170891) — each spectrum as OMNIC's `.SPA` and the `.CSV` OMNIC exports from it.
22. Belko, N. (2025). *Data for "Eco-friendly preparation of titanium dioxide / carbon nitride nanocomposites for photoelectrocatalytic applications"*. Zenodo. [doi:10.5281/zenodo.15267936](https://doi.org/10.5281/zenodo.15267936) — each workbook holds the measured regions and the authors' fit (components, background, residuals).
23. Willimetz, D.; Šinkovec, Ž. R.; Hamaekers, J.; Lapkin, A.; Khetan, A. (2026). *Supplementary files to "Finding the Right TEMPO: Multi-Objective Virtual Screening and Experimental Validation of TEMPO Derivatives for Aqueous Redox Flow Battery Catholytes"*. Zenodo. [doi:10.5281/zenodo.22938928](https://doi.org/10.5281/zenodo.22938928)
24. Qian, J. (2026). *Linear sweep voltammetry curves for the OER of samples synthesized via four repeated experiments*. Zenodo. [doi:10.5281/zenodo.18616779](https://doi.org/10.5281/zenodo.18616779) — CHI760E exports; the authors' E vs RHE, j and log j in the columns on the right.
25. Vander Griend, D. (2024). *Spectrophotometric Titration Datasets*. Zenodo. [doi:10.5281/zenodo.13972431](https://doi.org/10.5281/zenodo.13972431) — set A (GDP on a G protein, 43 spectra, 240–330 nm) written as CSV, one column per addition; the concentrations, from the same sheet, are in `uvvis_titulacion_union.yaml`.
26. Bronusiene, A.; Plšek, J. (2024). *Dataset for The impact of thermal treatment on the structural, optical and electrochemical characteristics of tin sulfide films*. Zenodo. [doi:10.5281/zenodo.17791762](https://doi.org/10.5281/zenodo.17791762) — CasaXPS VAMAS file as published: survey, S 2p, C 1s, Sn 3d and O 1s of the film annealed at 300 °C.
