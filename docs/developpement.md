# Construction et ressources visuelles

## Sources et sorties

Le site est servi comme un ensemble de fichiers statiques. [`scripts/build.mjs`](../scripts/build.mjs) utilise les modules natifs de Node.js ; aucune installation npm n’est nécessaire.

Il faut distinguer deux opérations :

| Opération | Fichiers écrits | Versionnés |
| --- | --- | --- |
| `npm run build` | `dist/`, entièrement reconstruit | Non |
| `node scripts/hero-svg.mjs` | Régions générées de l’accueil et de l’article P16, SVG dans `assets/vignettes/` | Oui |
| `node scripts/social-cards.mjs` | PNG dans `assets/social/` | Oui |

Les générateurs visuels sont lancés manuellement. La construction copie leurs résultats existants ; elle ne les exécute pas.

## Pipeline de construction

```sh
npm run build
```

La commande effectue les étapes suivantes :

1. Supprime puis recrée `dist/`.
2. Copie `index.html`, `404.html`, `blog/`, `projects/` et `assets/`, puis écrit `.nojekyll`.
3. Applique la typographie française aux pages HTML copiées.
4. Copie la vignette du blog de l’accueil dans la page 404 et lui ajoute une base d’URL.
5. Complète les métadonnées des pages autres que la 404.
6. Génère `feed.xml` et `sitemap.xml`.

Les sources restent inchangées. Le journal de construction indique les transformations, le nombre d’articles du flux et les avertissements éventuels.

[`scripts/lib/html.mjs`](../scripts/lib/html.mjs) fournit les utilitaires de lecture et de transformation du HTML. Il est conçu pour les pages bien formées du dépôt, sans moteur de modèles ni parseur HTML externe.

## URL du site

[`scripts/seo.mjs`](../scripts/seo.mjs) lit `SITE_URL`. Sa valeur par défaut est :

```text
https://speillet.github.io/portfolio/
```

Cette base sert aux URL canoniques, aux images de partage, aux données structurées, au flux, au sitemap et au préfixe de la 404. Elle doit inclure le chemin du site, par exemple `/portfolio/` sur GitHub Pages. Le script accepte HTTP ou HTTPS, ajoute le `/` final et retire paramètres et fragment.

Pour l’aperçu local :

```sh
SITE_URL=http://127.0.0.1:4173/ npm run build
npm run dev
```

Pour un autre hébergement :

```sh
SITE_URL=https://example.com/blog/ npm run build
```

Le [workflow de publication](../.github/workflows/pages.yml) n’impose actuellement aucune surcharge et utilise donc l’URL par défaut. Adapter son environnement de construction si le domaine ou le préfixe change.

## Typographie française

[`scripts/typo-fr.mjs`](../scripts/typo-fr.mjs) suit la langue du HTML : toute une page `lang="fr"`, ou les seuls blocs français dans une autre langue. Il ajoute les espaces insécables avant `:`, les espaces fines insécables avant `; ! ?` et entre un nombre et `%`, ainsi que les espaces insécables à l’intérieur des guillemets français.

Les attributs, les commentaires et les contenus de code, scripts et styles sont préservés. Un diagnostic peut être lancé sur une source sans la modifier :

```sh
node scripts/typo-fr.mjs blog/p16-ia-confiance/index.html
```

Les corrections sont appliquées aux copies dans `dist/`, pas aux fichiers à éditer.

## Métadonnées, flux et sitemap

Le build complète les balises manquantes à partir des métadonnées de chaque page : URL canonique, `og:url`, `og:site_name`, `twitter:card`, lien du flux et données structurées JSON-LD. Une image présente dans `assets/social/` permet aussi d’ajouter `og:image`, ses dimensions et sa description.

Les titres, descriptions, langues et dates viennent des sources HTML. Les balises déjà présentes sont conservées. Les données structurées décrivent l’auteur et le site sur l’accueil, puis un `BlogPosting` pour chaque article reconnu.

| Sortie | Contenu |
| --- | --- |
| `feed.xml` | Flux Atom des articles datés, triés par publication décroissante : titre, résumé, lien, auteur et dates. Le texte intégral n’est pas inclus. |
| `sitemap.xml` | Accueil, articles et projets reconnus, avec leur date de dernière modification lorsqu’elle est disponible. La 404 est exclue. |

Les articles reconnus suivent exactement `blog/<slug>/index.html`. Sans date de publication exploitable, un article est absent du flux et produit un avertissement, mais reste copié et présent dans le sitemap. `article:modified_time` est facultatif et utilise sinon la date de publication ; il n’est pas calculé à partir de Git.

Les pages projet suivent `projects/<slug>/index.html`. Elles bénéficient des métadonnées, des cartes de partage, de données structurées `Article` et d’une entrée dans le sitemap. Le flux Atom reste réservé au blog. L’entrée d’accueil et les liens depuis l’expérience sont édités manuellement.

La page GeoSkills utilise `assets/geoskills.css` et `assets/geoskills.js`. Son catalogue de six familles est entièrement présent dans le HTML ; JavaScript permet d’en afficher une à la fois. Le configurateur prépare les commandes du CLI Skills sans les exécuter. Les boutons de copie utilisent le presse-papiers lorsqu’il est disponible ; les commandes restent sélectionnables. Sans JavaScript, toutes les familles et la commande d’installation par défaut restent lisibles. Le schéma `assets/projects/geoskills/layers.svg` est une illustration originale, sans données réelles. Le catalogue et les exemples sont datés et reliés à la documentation du dépôt IGNfab ; vérifier ces sources lors d’une actualisation.

La page PAC / 3STR utilise `assets/pac-3str.css` et `assets/pac-3str.js`. Le comparateur affiche les sept dates RGB de la figure 5 du rapport. Un curseur natif accessible au clavier et au tactile règle les sept comparaisons ensemble ; la souris peut aussi glisser sur une image. Sur mobile, les gestes sur les images font défiler horizontalement la série. L’accueil montre les entrées et les reconstructions sur deux lignes alignées. Les boutons de scénarios affichent une figure à la fois. Sans JavaScript, la série comparée reste visible et les trois figures sont affichées. Les images du rapport et leur provenance sont documentées dans [`assets/projects/pac-3str/README.md`](../assets/projects/pac-3str/README.md).

L’article est centré sur l’adaptation d’U-TILISE et reprend le contexte, les protocoles et les résultats du rapport complet d’avril 2026. Ses tableaux distinguent reconstruction sur dix bandes, ablation de la cohérence radar et classification des cultures. Les dénominateurs, unités et gains calculés sont indiqués près des scores. La page et l’accueil ne mentionnent pas le rapport ni ses numéros de pages, figures et tableaux ; la provenance reste documentée dans le dépôt. Les tableaux défilent horizontalement sur mobile ; les compléments (métriques, inférence et séries réelles) utilisent des éléments `details` natifs.

La page Airbus / détection de bâtiments est volontairement plus sobre que la page PAC : une seule colonne de lecture, des titres descriptifs, un tableau et trois figures. Elle garde quelques règles de `assets/pac-3str.css` (images, lien de retour, liens de fin) et ajoute `assets/airbus-batiments.css` et `assets/airbus-batiments.js`. L’en-tête superpose à deux tuiles SpaceNet le contour des bâtiments annotés et la surface des bâtiments prédits ; deux boutons affichent ou masquent chaque calque. Sans JavaScript, les deux calques restent visibles avec leur légende. La page ne mentionne pas le rapport de stage ; les figures retenues, leur traitement et les chiffres repris sont documentés dans [`assets/projects/airbus-batiments/README.md`](../assets/projects/airbus-batiments/README.md). Seules les figures construites sur des données ouvertes sont reprises.

Une date simple devient midi UTC dans Atom. La date de modification de l’accueil dans le sitemap est déduite des dates des articles. Le sous-titre du flux reprend `.journal-intro` de l’accueil.

Le dépôt ne génère pas de `robots.txt` : son déploiement par défaut est situé sous le chemin `/portfolio/`, alors que ce fichier se place à la racine du domaine.

## Page 404

[`404.html`](../404.html) porte `noindex`. Sa vignette est vide dans la source : le build y copie le fragment `vignette:journal` de l’accueil. Il ajoute également `<base href="…">` avec le chemin de `SITE_URL`, pour que les ressources et les liens fonctionnent lorsque GitHub Pages affiche cette page à une adresse inconnue.

Après une construction avec l’URL locale, ouvrir `http://127.0.0.1:4173/404.html` pour vérifier son rendu. Le serveur Python ne substitue pas cette page à ses propres erreurs 404. Avec la configuration publique par défaut, sa base serait `/portfolio/`, qui ne correspond pas à la racine du serveur local.

Conserver les marqueurs `vignette:journal` dans l’accueil et dans la 404. Leur absence produit un avertissement de construction.

## Paysage et vignettes

[`assets/hero-painting.js`](../assets/hero-painting.js) définit une scène déterministe et son rendu Canvas. L’accueil propose trois perspectives, également accessibles au chargement par paramètre d’URL :

| Perspective | Paramètre | Lumière |
| --- | --- | --- |
| Couverture du sol | `?mode=land` | Aube |
| Images satellites | `?mode=satellite` | Brume matinale |
| Agents IA | `?mode=agents` | Crépuscule |

Sans JavaScript, ou en cas d’échec du rendu Canvas, le paysage SVG reste visible. [`assets/main.js`](../assets/main.js) gère les boutons, leur état accessible et les annonces de changement. Il assure aussi le suivi du sommaire des articles. Les animations et ce suivi respectent la préférence de réduction des mouvements.

Après une modification du moteur de peinture ou du générateur des vignettes (`scripts/hero-svg.mjs`), régénérer les éléments statiques :

```sh
node scripts/hero-svg.mjs
```

Cette commande réécrit les zones `hero:fallback`, `hero:overlay`, `hero:labels`, `hero:glints` et `hero:keys` de `index.html`. Elle génère aussi :

- `assets/vignettes/dawn.svg` : couverture du blog et en-tête de l’article ;
- `assets/vignettes/evening.svg` : bande de contact de l’accueil ;
- `assets/vignettes/dusk.svg` : fermeture de l’article.

Le script actualise les marqueurs de vignette de l’accueil et cible explicitement `blog/p16-ia-confiance/index.html` pour ses vignettes. Il ne parcourt pas les futurs articles. Ceux-ci peuvent réutiliser les fichiers SVG par une balise `<img>`.

Les commentaires `<!-- hero:… -->` et `<!-- vignette:… -->`, avec leurs marqueurs de fermeture, délimitent les régions générées. Les conserver : une modification manuelle à l’intérieur peut être remplacée à la prochaine génération.

## Images de partage

[`scripts/social-cards.mjs`](../scripts/social-cards.mjs) crée des PNG de **1200 × 630 pixels** à partir du titre, de la catégorie, des styles et de la vignette de chaque page. Il utilise un Chrome local en mode headless, sans dépendance npm supplémentaire. Un accès réseau est nécessaire pour charger les polices Google Fonts.

```sh
node scripts/social-cards.mjs
```

Sans argument, la commande traite l’accueil, les articles directs de `blog/` et les projets directs de `projects/`. Pour limiter la génération :

```sh
node scripts/social-cards.mjs home p16-ia-confiance
CHROME=/usr/bin/google-chrome node scripts/social-cards.mjs pac-3str
```

Les noms correspondent à `home` pour l’accueil et au slug pour chaque article. Les images sont écrites dans `assets/social/<nom>.png`. Le générateur lit les sources, sans modifier les pages HTML.

Par défaut, l’exécutable attendu est `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. Pour une autre installation :

```sh
CHROME="/chemin/vers/chrome" node scripts/social-cards.mjs p16-ia-confiance
```

Les cartes affichent aussi l’adresse du site. Si elle change, employer le même `SITE_URL` pour les cartes et pour la construction. Une police ou une illustration non chargée fait échouer la génération ; un PNG dépassant 300 Ko produit un avertissement. Le script peut écrire un PNG avant de signaler un échec : vérifier le journal et le rendu avant de conserver l’image.

Après un changement du paysage, l’ordre de régénération est :

```sh
node scripts/hero-svg.mjs
node scripts/social-cards.mjs
npm run build
```

Après une modification de titre, régénérer la carte concernée avant la construction. Si la fonction de l’auteur change, mettre à jour les en-têtes HTML, la présentation sur l’accueil et `JOB_TITLE` dans `scripts/seo.mjs`, puis régénérer toutes les cartes. Une modification des polices ou des styles utilisés par les cartes demande aussi leur régénération. Après une modification de texte courant, relancer uniquement le build. Versionner les modifications des sources et des images générées, puis laisser le workflow publier `dist/`.
