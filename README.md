# Mission Ivoiro-Coréenne de Côte d’Ivoire

Application en français avec site public, gestion des contenus et espace de collaboration réservé aux églises. Le serveur Express et la base SQLite fonctionnent avec Node.js 22.13 ou une version ultérieure.

## Démarrage

```sh
npm ci
npm run build
MIC_ADMIN_EMAIL=admin@example.org MIC_ADMIN_PASSWORD='<12 caractères au minimum>' npm start
```

Sur une nouvelle base, le serveur crée le premier compte d’administration. Si les variables sont omises, il utilise `admin@mic-ci.test` et affiche un mot de passe aléatoire dans le terminal au premier démarrage. `PORT` vaut 3000 par défaut. `MIC_DATA_DIR` définit le dossier de stockage persistant, `data/` par défaut. En déploiement, configurez un domaine HTTPS et conservez ce dossier sur un volume persistant. Sauvegardez la base avec une sauvegarde SQLite cohérente et incluez le sous-dossier `uploads/`.

## Développement depuis Codex

Travaillez dans le dépôt GitHub `gdeyedianemarleine/mic-ci`. Après `npm ci`, lancez `npm run build`, `npm run check` et `npm test` avant de commiter les fichiers modifiés. Le test crée un stockage temporaire et vérifie la connexion, la publication et la persistance après redémarrage.

La branche de déploiement est `main`. Après un push, lancez **Deploy** dans Coolify ou configurez le webhook GitHub de l’application pour le déploiement automatique. Gardez les secrets dans Coolify et les données du CMS sur le volume Docker.

## Hébergement temporaire sur Netlify

Importez le dépôt GitHub existant dans Netlify avec la branche `main`. La configuration `netlify.toml` publie les fichiers de `public` et déploie la fonction du CMS sous Node.js 24. Configurez ces deux variables dans le tableau de bord Netlify avant le premier démarrage, avec accès pour les fonctions en production.

- `MIC_ADMIN_EMAIL` contient l’adresse de l’administrateur.
- `MIC_ADMIN_PASSWORD` contient un mot de passe unique de 12 à 256 caractères.

Après déploiement, ouvrez `/healthz` puis connectez-vous sur `/admin`. Le premier démarrage initialise la base avec les contenus de démonstration du dépôt. Une modification ultérieure du mot de passe se fait dans **Mon compte**. Avec l’intégration GitHub active, chaque push sur `main` déclenche une reconstruction du site.

Netlify Blobs conserve un instantané SQLite par site et les photos dans des objets séparés. Chaque requête dynamique charge la base. Les écritures conditionnelles évitent qu’une modification concurrente en écrase une autre. Si le serveur signale un conflit, rechargez le contenu et réessayez. Les images sont limitées à 4 Mo chacune. Ce mode vise un usage provisoire à faible trafic. Surveillez les crédits et sauvegardez les données avant un changement de site ou d’hébergeur. Les déploiements de prévisualisation d’un même site partagent son stockage. Réservez ce site aux branches de confiance.

## Oracle Cloud Always Free

Pour héberger Coolify et MIC-CI sur une VM, utilisez une instance Ampere A1 Flex dans la région principale du compte, avec Ubuntu 24.04 LTS ARM64. Une configuration de 2 OCPU, 6 Go de mémoire et 50 Go de disque convient à un premier déploiement. Vérifiez le quota disponible et le coût estimé de chaque ressource avant de valider la création. La capacité varie selon la région et Oracle peut récupérer les instances inactives. Prévoyez une sauvegarde hors de la VM. [Conditions et quotas Oracle](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)

## Hébergement sur Coolify

1. Installez Coolify sur un VPS Linux et choisissez ce serveur pour le projet MIC-CI. [Installation de Coolify](https://coolify.io/docs/get-started/installation)
2. Dans Coolify, créez une application depuis le dépôt public `https://github.com/gdeyedianemarleine/mic-ci`, branche `main`. Choisissez **Docker Compose** comme type de build, la racine `/` comme répertoire de base et `/compose.yaml` comme chemin du fichier. [Configuration de Docker Compose](https://coolify.io/docs/knowledge-base/docker/compose)
3. Dans les variables d’environnement, renseignez `MIC_ADMIN_EMAIL` et `MIC_ADMIN_PASSWORD` avant le premier déploiement. Le mot de passe doit comporter au moins 12 caractères. Le compte est créé uniquement lorsque le volume ne contient aucun administrateur. Conservez ces valeurs dans Coolify.
4. Associez le domaine HTTPS au service **mic-ci**. Si vous possédez un domaine, faites pointer son DNS vers le VPS. Dans Coolify, une valeur comme `https://mission.example.org:3000` indique que le proxy doit joindre le service sur son port interne 3000. Les visiteurs utilisent ensuite `https://mission.example.org`.
5. Lancez **Deploy** et vérifiez l’accueil, `/healthz` et la connexion sur `/admin` en HTTPS.

Le volume Docker `mic-ci-data` conserve la base SQLite et les photos téléversées lors des redéploiements. Laissez une seule instance de l’application par volume. Sauvegardez régulièrement le dossier de données, y compris `uploads/`.

## Parcours

- **/** — accueil, cartes d’activités et globe interactif. Le globe accepte la souris, le tactile et les touches fléchées. La rotation automatique reprend après manipulation.
- **/admin** — gestion des pages, du menu, des actions, des annuaires, des albums, de la médiathèque, des messages et des comptes. L’éditeur permet d’enregistrer un brouillon, d’en ouvrir l’aperçu privé, de publier le contenu et de restaurer une version antérieure. Les images téléversées deviennent publiques lorsqu’un contenu publié les utilise. La médiathèque permet de téléverser ou de retrouver des images indépendamment de l’éditeur.
- **/reseau** — espace de publication privé pour les membres. Un administrateur crée les comptes et peut modérer les publications.
- **/contact** — les messages sont enregistrés sous **Messages reçus** dans le tableau de bord.
- **/eglises** et **/etablissements** — annuaires publics interrogeables dès la publication de fiches.

Les contenus initiaux reprennent les informations fournies sur la mission. Publiez les fiches officielles des églises et des établissements depuis l’administration. Les illustrations générées servent de contenu de démarrage. Installez les visuels officiels via la médiathèque et mettez à jour les couvertures dans les fiches correspondantes.

## Import des annuaires

Dans **Églises** ou **Établissements**, ouvrez **Importer un CSV** et téléchargez le modèle correspondant. Conservez les en-têtes et ajoutez une ligne par fiche. Le nom est obligatoire, ainsi que le type pour les établissements. Le code d’adresse de la fiche (slug) peut être fourni ou généré à partir du nom et de la ville.

La vérification indique les nouvelles fiches, les doublons détectés par nom et ville ou par slug, et les données à corriger. Les fiches existantes sont conservées. Après vérification, importez jusqu’à 500 nouvelles fiches en brouillon. Depuis la liste, sélectionnez les brouillons contrôlés puis utilisez **Publier la sélection**.

Le globe utilise les données Natural Earth distribuées par `world-atlas`. Les icônes proviennent de Lucide. Les polices sont Manrope et Inter.

## MIC-CI Studio

Dans **Administration → Pages**, choisissez **Créer avec Studio** ou **Studio** sur une ligne existante. Le bloc **Page classique** conserve les fonctions de la page d’origine, y compris le globe, les annuaires et les formulaires. Le retirer remplace leur affichage par votre composition. Vous pouvez le réinsérer à la racine.

- Glissez un bloc sur une section pour l’y ajouter, ou sur un élément pour le placer avant. Le panneau **Plan** permet de déplacer les éléments imbriqués. Double-cliquez sur un texte pour le modifier.
- Utilisez **Style** pour régler le rendu sur ordinateur, tablette et téléphone. Le seuil téléphone est de 600 px et celui de la tablette de 950 px. **Aperçu** ouvre la composition avec le contenu classique et désactive les formulaires.
- **Page** permet de modifier le titre, le menu, le référencement et l’adresse des pages libres. Les identifiants des pages intégrées sont fixes.
- **Ctrl/Cmd + S** enregistre un brouillon ou une copie privée par administrateur sur le serveur. Une copie de secours reste dans l’onglet pendant la saisie. **Publier** ou **Mettre à jour** rend les changements publics. Retrouvez les révisions dans l’éditeur classique.
- Les modèles personnels restent dans le navigateur. Exportez les blocs en JSON pour les transférer. Les fichiers médias ne sont pas inclus. Limites par composition de 150 blocs, 6 niveaux et 180 000 caractères JSON. Aucun script ou HTML libre ne peut être importé.

## Accueil de la mission

Le bandeau utilise les frontières de Natural Earth distribuées dans world-atlas, la projection orthographique de D3 et la police Source Serif 4. Les fichiers sont compilés localement avec `npm run build`. La durée de la visite dépend du nombre d’églises. Le réglage système de réduction des animations affiche la carte sans défilement automatique.

- Dans **Réglages → Présentation institutionnelle**, les champs laissés vides masquent les sections correspondantes. Indiquez un enseignant par ligne sous la forme `Nom | Matière` et un dirigeant sous la forme `Nom | Fonction | URL de la photo`.
- Les actions illustrées alimentent le carrousel. Les actions à la une s’affichent en cartes. Les albums publiés peuvent comporter un lien HTTPS direct vers une vidéo MP4 ou WebM en plus des images.
- Les choix FR, EN et 한 concernent la navigation, le bandeau et des libellés de la page d’accueil. Les articles et les renseignements saisis dans le CMS conservent leur langue de rédaction.

## Carte des églises

Dans **Administration → Églises**, saisissez la ville et vérifiez la position proposée. Un repère de ville correspond au centre approximatif de la localité, sans géocodage externe. Utilisez les coordonnées du lieu de culte pour un positionnement précis. Vous pouvez cliquer sur la carte ou utiliser la position de votre appareil si vous êtes sur place. Les coordonnées publiées sont publiques.

Les fichiers CSV acceptent les colonnes facultatives `latitude` et `longitude` en degrés décimaux. Utilisez un point-virgule comme séparateur si les décimales sont écrites avec des virgules. Les brouillons peuvent rester sans emplacement. Pour publier, indiquez une localité reconnue ou les deux coordonnées GPS. La scène 3D présente des maquettes symboliques et enchaîne les localités proches en gros plan. Les images ne reproduisent pas les bâtiments réels.

La carte s’affiche automatiquement après le survol de l’Afrique. Les localités dans la rubrique Églises permettent de choisir le point de vue. La carte permanente de l’annuaire suit la recherche et le filtre régional. Les bannières défilent toutes les six secondes avec les trois premières actions à la une. Le deuxième diaporama présente les actions avec image.

Sources géographiques et licences dans `public/assets/licenses/ci.txt`. Le répertoire local des villes provient de GeoNames et les contours simplifiés de Natural Earth. Les traits intérieurs sont illustratifs.

### Studio et composition assistée

Dans Pages, Églises, Établissements, Actions ou Galeries, ouvrir **Studio** sur la ligne à modifier. L’onglet **Page** contient les champs de la fiche et le bouton **Réglages du site**. Ces réglages communs sont enregistrés séparément et prennent effet immédiatement. Le bloc **Page classique** conserve les interactions propres à la fiche. Utiliser **Aperçu** pour vérifier le résultat et **Copie privée** avant la mise en ligne.

**Assistant IA** ajoute une proposition modifiable après validation. Le moteur local compare la consigne française à des exemples par similarité TF-IDF et assemble des blocs prédéfinis. Exemple de consigne à essayer dans Studio

> Crée une page « Bienvenue » pour nos écoles avec une FAQ et un formulaire d’inscription, en fondu sur 1,5 seconde.

Le mode OpenAI est facultatif. Netlify AI Gateway peut fournir automatiquement `OPENAI_API_KEY` et `OPENAI_BASE_URL` aux fonctions. Hors Netlify, configurer la clé côté serveur. Le modèle par défaut est `gpt-4.1-mini`, modifiable avec `MIC_AI_MODEL`. Les appels peuvent consommer des crédits. Le Studio sélectionne le mode local à l’ouverture. En mode OpenAI, la consigne et le titre sont transmis au service. Pour demander une modification, cocher **Retravailler la proposition affichée** et préciser les changements. Cette option transmet aussi les blocs proposés. La publication reste manuelle. Ne jamais ajouter de clé au dépôt ni au navigateur.

Le bloc formulaire ajoute jusqu’à huit questions facultatives aux champs nom, e-mail, objet et message. Écrire une question par ligne, par exemple `Téléphone|tel` ou `Date de visite|date`. Les types disponibles sont `text`, `tel`, `date` et `number`. Les réponses arrivent dans Messages avec le titre de la page.
