# Visuels Airbus / détection de bâtiments

Source fournie par Stéphane Peillet : `rapport_de_stage_airbus_stephane_peillet.pdf`, « Semantic segmentation for building detection with satellite images », Télécom Paris, MS Big Data, 29 janvier 2020 (53 pages). Les pages indiquées ci-dessous sont celles imprimées dans le rapport. Dans le PDF, la couverture, les remerciements et le sommaire décalent les numéros physiques de deux pages.

Le rapport porte une mention de propriété d’Airbus Defence and Space, qui interdit sa reproduction et sa diffusion sans autorisation. Le PDF n’est pas distribué avec le site. Seules les figures construites sur des données ouvertes (SpaceNet) sont reprises. Les figures montrant des images Pléiades, les captures de l’outil interne et les schémas d’articles tiers ne le sont pas.

| Fichier | Source | Traitement |
| --- | --- | --- |
| `vegas-image.webp`, `paris-image.webp` | Panneau gauche des figures 16 et 17 | Recadrage carré, agrandissement ×2 (Lanczos), WebP qualité 90 |
| `vegas-reference.webp`, `paris-reference.webp` | Panneau central des figures 16 et 17 | Pixels de la classe bâtiment extraits par seuil de couleur, agrandissement ×2 au plus proche voisin, fermeture morphologique de 7 pixels pour combler les pixels isolés, puis seul le bord intérieur du masque (4 pixels) est conservé, en cyan sur fond transparent |
| `vegas-prediction.webp`, `paris-prediction.webp` | Panneau droit des figures 16 et 17 | Même extraction, surface pleine en orange sur fond transparent |
| `spacenet-villes.webp` | Figure 10, p. 20 | Image complète, WebP qualité 88 |
| `decalage.webp` | Figure 6, p. 13 | Image complète, WebP qualité 88 |

Les trois panneaux des figures 16 et 17 ont la même emprise : 308 pixels de large pour Las Vegas, 306 pour Paris. Les calques sont découpés aux mêmes coordonnées que l’image, ce qui permet de les superposer. Aucune prédiction n’est retouchée.

Les images SpaceNet sont diffusées sous licence CC BY-SA 4.0. Le crédit figure sous les figures de la page et sur l’accueil.

Extraction : PyMuPDF, puis encodage avec Pillow.

## Données numériques reprises dans la page

- Scores par ville : figure 14, p. 23 (F1 et IoU de la classe bâtiment). Le classement du défi SpaceNet (figure 15) n’est pas repris : sa métrique porte sur des polygones et son jeu de test n’a pas d’annotations publiques.
- Jeu de référence : IoU 0,68 et F1 0,81, p. 28. Composition : tableau 1, p. 37. La colonne « Number of tiles » du rapport contient en fait la taille des tuiles et n’est pas reprise. Le total de pixels imprimé (6,98 × 10⁹) ne correspond pas à la somme des lignes (7,88 × 10⁹), alors que les pourcentages correspondent à cette somme ; seuls les pourcentages sont affichés.
- Données d’origine contre données reprojetées : figure 21 et p. 29, constat qualitatif.
- Hyperparamètres : fenêtre de 512 × 512, lots de 6, environ 30 époques, p. 44 ; taux d’apprentissage optimal de 3 × 10⁻⁴, p. 45. Les quatre valeurs testées sont lues dans la légende de la figure 29.
- Architectures comparées : légende de la figure 28 (U-Net, LinkNet, FPN, PSPNet, encodeur ResNet-152) et p. 41.
- Les résultats des expériences de préentraînement (tableau 2, p. 38) ne figurent pas dans le rapport et ne sont pas présentés.
