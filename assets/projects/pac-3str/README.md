# Visuels PAC / 3STR

Sources fournies par Stéphane Peillet : l’extrait `3STR-IGN-E2.1.2 - Rapport Dénuagement Pixel_cut.pdf`, puis le rapport complet `3STR-IGN-E2.1.2 - Rapport Dénuagement Pixel 2.pdf` (livraison V.0, avril 2026). Les pages indiquées ci-dessous sont celles imprimées dans le rapport. Dans le PDF complet, la couverture décale les numéros physiques d’une page.

| Fichier | Source | Traitement |
| --- | --- | --- |
| `architecture.webp` | Figure 3, p. 14 (page 3 de l’extrait), schéma U-TILISE de Corine Stucker et al. reproduit dans le rapport | Extraction de l’image, transparence sur blanc, WebP qualité 92 |
| `incrustation.webp` | Figure 5, p. 18 (page 7 de l’extrait) | Même traitement, dimensions conservées |
| `aleatoire.webp` | Figure 6, p. 19 (page 8 de l’extrait) | Même traitement, dimensions conservées |
| `consecutif.webp` | Figure 8, p. 21 (page 10 de l’extrait) | Même traitement, dimensions conservées |
| `entree-t1.webp` à `entree-t7.webp` | Figure 5, t1 à t7, ligne Inputs, RGB | Sept recadrages de 200 × 200 pixels, WebP sans perte |
| `reconstruction-t1.webp` à `reconstruction-t7.webp` | Figure 5, t1 à t7, ligne Predictions, RGB | Sept recadrages de 200 × 200 pixels, WebP sans perte |
| `circa-couverture.webp` | Carte d’échantillonnage de CIRCA+, p. 6 (page 7 du PDF complet) | Image complète, transparence sur blanc, WebP qualité 92 |
| `utilise-reel-1.webp` | Figure 20, p. 40 (page 41 du PDF complet) | Série U-TILISE sans masquage synthétique, image complète, WebP qualité 92 |
| `utilise-reel-2.webp` | Figure 21, p. 41 (page 42 du PDF complet) | Même traitement |

Les coordonnées sont exprimées en pixels dans l’image extraite de 1543 × 1526 pixels. Les abscisses gauches des sept dates sont `52, 266, 480, 694, 908, 1123, 1337`. L’ordonnée supérieure est `294` pour les entrées et `549` pour les reconstructions. Chaque recadrage mesure 200 × 200 pixels. Les figures complètes sont préservées, sans retouche des résultats.

L’accueil présente les entrées et les reconstructions en deux lignes alignées sur les mêmes dates. La page projet montre les sept dates côte à côte, avec un réglage de comparaison commun. Sur écran étroit, le défilement horizontal préserve l’ordre temporel. Les images claires t2, t4 et t6 sont également incluses : elles font partie du contexte temporel du modèle. La carte de partage reprend la figure 5 complète.

Extraction : `pdfimages -png` (Poppler), puis encodage avec Pillow, en utilisant le masque alpha associé à chaque image sur un fond blanc. Le PDF source n’est pas distribué avec le site.

## Données numériques reprises dans l’article

- Reconstruction : tableau 3, p. 33, colonnes `Overall` d’U-TILISE sur dix bandes. Les métriques sont recopiées, sans les recalculer à partir des valeurs par bande. Les résultats sur les parcelles proviennent du tableau 4, p. 35.
- Cohérence radar : MAE et RMSE du tableau 5, p. 36, pour U-TILISE avec et sans cohérence. Les facteurs d’augmentation de MAE sont calculés à partir de ces valeurs arrondies (environ ×3,1 et ×5,1).
- Classification : lignes Sentinel-2 et U-TILISE du tableau 6, p. 46. Les gains sont des différences en points : Macro F1 +7,62 ; F1 pondéré +6,43 ; Micro F1 +5,59. La population décrite est d’environ 176 000 parcelles et 20 classes. Le constat par classe repose sur le tableau 7, p. 47.
- Le périmètre éditorial demandé est le travail autour d’U-TILISE. Les autres modèles du rapport ne sont pas présentés.
