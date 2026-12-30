# Passation : Labo Kinect (30 décembre 2026, 15 h 40)

Site en ligne : https://labo-kinect.netlify.app (projet Netlify « labo-kinect », id bcdb310b-b5b4-43a1-a42f-f60578b54f6a).
Publié 5 fois aujourd'hui par Claude dans le canal principal (pas par Claude Code). Dernière publication vers 15 h 47.

## 0. Vérification du 30 déc., 15 h 45 (à la demande d'Isa)

- Comparaison du déploiement de Claude Code (14 h 55, id 6b3561bd97341172cc7860b3) avec la version en ligne : **aucun fichier de Claude Code n'a été modifié ni supprimé**, sauf `tout/tout.js` (l'accueil). Les fichiers de `tout/table/` sont identiques.
- « La table qui prend vie » (monde 8, `tout/table/`, Claude Code) avait été retirée de l'accueil par Claude Code le 30 déc. Elle est **remise sur l'accueil** (`ORDRE=[11,5,10,7,9,8,12,13,0,2,3,4]`).
- Mon monde 13 (`tout/dessin/`) s'appelait aussi « La table qui dessine » : il est **renommé « Peindre dans les airs »** pour ne pas être confondu.

## 1. Où est le code

- **Le site complet n'est que sur Netlify.** Pour repartir de la version en ligne : Netlify > labo-kinect > Deploys > dernier déploiement > Download (zip), ou `curl` des fichiers.
- **Mes nouveaux fichiers** : ce dépôt, branche `claude/confident-newton-3az08k`, dossier `Kinect_Labo/site-ajouts/` (mêmes chemins que sur le site) :
  - `tout/monde-corps.js` : les mains (Kinect, webcam, souris, démo) pour mes mondes; s'appuie sur `tout/profondeur.js` du site.
  - `tout/gravite/index.html` : Soleils, planètes et trous noirs, en 3D (three.js de `../renarde/lib/`).
  - `tout/tambours/index.html` : Les tambours dans les airs.
  - `tout/dessin/index.html` : Peindre dans les airs (anciennement « La table qui dessine », renommé).
  - `gravite.jpg`, `tambours.jpg`, `dessin.jpg` : images des portes (à la racine du site).
- **`tout/tout.js` a été modifié directement sur Netlify** (pas de copie dans GitHub). La version en ligne est la bonne : la télécharger avant de la toucher.

## 2. Ce qui a changé dans `tout/tout.js` (version en ligne)

- Mondes ajoutés : 11 gravité 3D (1re rangée), 12 tambours et 13 dessin (`bas:true` = 2e rangée). `OFFRE`, `MOTS`, `TEL` complétés.
- `ORDRE=[11,5,10,7,9,12,13,0,2,3,4]` : le monde 6 « Soleils et planètes » est retiré de l'accueil (réuni dans 11). Ses fichiers restent sur le site.
- Portes : plus d'étiquette jaune « Démo ». Chaque choix montre toujours Kinect, Webcam, Démo, Souris; ce qui manque est grisé « À venir ».
- Bouton « Voir la démo » de l'accueil caché (`$('demo').style.display='none'`; la commande « demo » du téléphone marche encore).
- CSS ajouté par tout.js : `#seuil{--w:min(13.4vw,...)}` au-dessus de 821 px (6 portes par rangée), `h1{padding-right:0}`, `--h:96px` si la hauteur ≤ 640 px.
- **Souris pour 0, 2, 3, 4** (atelier, montagnes, orchestre, amazone) : `jouer()` met `labo.mode='demo'` + `labo.souris=true`; `labo.scene` renvoie `sourisScene(t)` : une silhouette dont la main droite suit la souris (bouton enfoncé = les deux bras). La souris est lue dans l'iframe (`labo.ptr`). Essayé dans l'atelier : le bras suit bien.
- **Kinect pour 5 (infini) et 10 (mains de lumière)** : dans `charger()`, `getUserMedia` de l'iframe est remplacé par `labo.flux()` (image couleur de la Kinect, 127.0.0.1:8767/couleur.jpg, sinon OBS), et leur bouton caméra est cliqué.
- **`suivreMaison(i)`** : pour 5 et 10 en Kinect, et pour 9 (île) en Kinect ou webcam, la maison lance elle-même `prof.brancher` et envoie les squelettes à `labo.corps` : la porte faite avec les bras marche dans ces mondes. Arrêté dans `quitter()`.
- **Île (9) en Kinect et webcam** : `labo.bras` (0 = bras baissés, 1 = bras levés) remplace 70 % du souffle dans `voyage.monde.peindre` (`e.souffle`, `e.mer`) : ouvrir les bras fait inspirer l'île.

## 3. Comment j'ai publié (le connecteur Netlify est bloqué depuis le cloud)

Dans le Chrome d'Isa, onglet app.netlify.com : API Netlify avec la session (`/access-control/bb-api/api/v1/...`) : liste des fichiers du déploiement courant (`deploys/{id}/files`), sha1 des nouveaux fichiers (pris sur raw.githubusercontent.com de cette branche), `POST sites/{id}/deploys` avec `{files}` (brouillon d'abord avec `draft:true`), puis `PUT deploys/{id}/files/{chemin}` pour les fichiers demandés. Depuis Claude Code sur le Mac, `netlify deploy --prod` sur un dossier complet marche aussi.

## 4. Jamais essayé avec la vraie Kinect

Tout ce qui précède a été essayé seulement en démo et à la souris. À 15 h 38, l'accueil affichait « Kinect prête ».

## 5. À tester avec la Kinect

1. Gravité : main immobile, plus haute que la taille, 0,5 s : un astre naît; geste vif : il est lancé. Deux mains au-dessus des épaules : la vue tourne; les écarter : zoom.
2. La porte (mains jointes au-dessus de la tête) ne doit pas se déclencher en zoomant.
3. Tambours : frapper vers le bas; deux mains ensemble = grosse caisse.
4. Table qui dessine : main poussée vers la Kinect = peint (seuil `pousse > 10` en gris de profondeur, environ 16 cm devant le corps).
5. Infini et Mains de lumière en Kinect : l'image couleur arrive-t-elle? La porte avec les bras marche-t-elle?
6. Île en Kinect ou webcam : ouvrir les bras fait-il inspirer l'île?

## 6. Reste à faire

- Aucun choix « À venir » ne reste, sauf ce que les essais montreront.
- La Souris des mondes du corps passe par le mode « demo » : vérifier l'amazone (elle joue peut-être son propre film en démo) et l'orchestre.
