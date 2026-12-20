# Rédiger et publier un article

Les articles sont des pages HTML écrites directement dans le dépôt. Il n’y a ni CMS, ni conversion Markdown, ni génération automatique de la liste de l’accueil.

## Créer la page

Créer `blog/<slug>/index.html`, avec un slug court et stable, par exemple `blog/mon-article/index.html`. Ce chemin donne l’URL publique `<SITE_URL>blog/mon-article/`.

Seuls les articles placés à ce niveau de dossier sont reconnus pour le flux Atom, le sitemap et les données structurées `BlogPosting`. Un chemin comme `blog/2026/mon-article/index.html` ne bénéficie pas de cette reconnaissance.

L’[article P16](../blog/p16-ia-confiance/index.html) fournit un exemple complet. En le réutilisant, remplacer le contenu, les métadonnées, les crédits, les sommaires et les liens de navigation propres à l’article.

## Renseigner les métadonnées

Conserver la langue de la page et renseigner les informations éditoriales dans le `<head>` :

```html
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="Résumé précis de l’article.">
    <meta property="og:type" content="article">
    <meta property="og:title" content="Titre de l’article">
    <meta property="og:description" content="Résumé pour le partage.">
    <meta property="og:locale" content="fr_FR">
    <meta property="article:author" content="Stéphane Peillet">
    <meta property="article:published_time" content="2026-12-19">
    <title>Titre de l’article — Stéphane Peillet</title>
    <link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="../../assets/styles.css">
    <link rel="stylesheet" href="../../assets/blog.css">
    <script src="../../assets/main.js" defer></script>
  </head>
  <!-- Reprendre ensuite la structure complète de l’article de référence. -->
</html>
```

Pour les polices et les éléments communs de navigation, reprendre également les liens et le balisage de la page de référence. Depuis `blog/<slug>/`, `../../` ramène à la racine du site ; utiliser ce préfixe pour les ressources et les liens vers l’accueil.

Le `<h1>`, le titre Open Graph, la description et l’extrait de l’accueil doivent correspondre au même contenu. La date affichée dans `<time datetime="…">` et le temps de lecture sont modifiés manuellement.

Lors d’une révision substantielle, conserver la date de publication et ajouter ou actualiser :

```html
<meta property="article:modified_time" content="2026-12-20">
```

Les dates peuvent être indiquées au format `YYYY-MM-DD` ou avec une heure et un fuseau explicites. Le build ne déduit pas la date de modification de Git ou du fichier.

La construction ajoute les URL canoniques, le lien du flux et les métadonnées de partage manquantes à partir de ces informations. Les titres et descriptions restent à écrire dans la source. Une balise déjà présente est conservée : éviter de copier une URL canonique ou une image sociale appartenant à un autre article.

## Structurer le contenu et les attributions

Conserver les classes utilisées par la mise en page : `blog-page`, `article-heading`, `article-layout`, `article-content` et `article-end`. Chaque section doit avoir un identifiant unique :

```html
<section id="mon-sujet" aria-labelledby="mon-sujet-title">
  <h2 id="mon-sujet-title">Un titre qui décrit le sujet</h2>
  <p class="article-speaker">
    Présentation de <a href="https://example.com/profil">Prénom Nom</a>, organisme.
  </p>
  <p>Le problème, l’approche présentée et le cas d’usage.</p>
</section>
```

L’auteur de l’article est son rédacteur. Les présentateurs sont crédités dans `.article-speaker`, sous le titre de leur intervention. Relier leurs noms à un profil LinkedIn confirmé ou à une page institutionnelle ; conserver une attribution collective quand aucun nom individuel n’est établi.

Pour un compte rendu, partir des notes : expliquer les notions abordées et développer les cas présentés. Distinguer les résultats annoncés des compléments documentaires. Les liens vers les projets, les méthodes et les sources doivent figurer près des passages concernés. Garder un style technique, direct, naturel et concis, sans ajouter de dérivations étrangères aux interventions.

## Maintenir les deux sommaires

Le sommaire mobile (`.article-mobile-toc`) et le sommaire latéral (`.article-sidebar`) sont écrits séparément dans le HTML. Ils doivent pointer vers les mêmes identifiants, dans l’ordre des sections :

```html
<a href="#mon-sujet">Mon sujet</a>
```

Le suivi de lecture JavaScript utilise les liens du sommaire latéral. Sans JavaScript, les ancres et le sommaire mobile restent utilisables. Après un changement de structure, mettre les deux listes à jour et vérifier leurs liens.

Pour les tableaux larges, reprendre le conteneur `.table-scroll` de la page P16 afin de conserver le défilement horizontal et l’accès au clavier.

## Ajouter l’entrée sur l’accueil

Dans [`index.html`](../index.html), ajouter une entrée `.journal-entry` dans la section `#journal`, en reprenant le balisage existant. Mettre à jour le titre, l’extrait, la date et les liens vers `./blog/<slug>/`.

Un bloc français dans l’accueil anglais doit porter `lang="fr"`. Cela permet notamment au build d’appliquer la typographie française au bon endroit.

L’entrée d’accueil est indépendante du flux : ajouter le fichier de l’article ne crée pas cette entrée automatiquement.

## Illustrations et image de partage

Les vignettes existantes peuvent être réutilisées avec un chemin relatif :

```html
<!-- vignette:article -->
<img src="../../assets/vignettes/dawn.svg" alt="" width="640" height="360" decoding="async">
<!-- /vignette:article -->
```

Cet exemple concerne une illustration décorative ; fournir un texte alternatif descriptif si l’image apporte une information au contenu.

Le générateur d’images de partage reconnaît ces marqueurs et reprend la vignette de l’article. En leur absence, il utilise celle du blog sur l’accueil. Générer la carte du nouvel article avec Chrome installé :

```sh
node scripts/social-cards.mjs mon-article
```

La sortie est `assets/social/mon-article.png`. Le build la détecte et ajoute les balises Open Graph correspondantes. Régénérer cette image après un changement de titre ou d’illustration. Voir les [prérequis du générateur](developpement.md#images-de-partage).

## Prévisualiser et publier

```sh
SITE_URL=http://127.0.0.1:4173/ npm run build
npm run dev
```

Ouvrir `http://127.0.0.1:4173/blog/<slug>/`, vérifier les sommaires, les sources et le rendu sur écran étroit. Si le serveur tourne déjà, seule la construction doit être relancée.

Un article daté est ajouté automatiquement au flux Atom lors de la construction. **Retirer sa date ne le transforme pas en brouillon** : le fichier reste publié et figure dans le sitemap. Conserver les brouillons hors des répertoires copiés par le build.

Pour publier, versionner la page, son entrée d’accueil et les ressources nécessaires, puis pousser sur `main`. Le [workflow GitHub Pages](../.github/workflows/pages.yml) construit et publie le site. Ne pas modifier ni versionner `dist/`.
