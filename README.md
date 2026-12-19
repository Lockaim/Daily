# Planning repas

Application statique (HTML, CSS et JavaScript purs, sans build) : vues Jour, Semaine et TV, modèles, batch-prep et liste de courses.

## Déployer sur GitHub Pages

1. Crée un dépôt GitHub et pousse les 6 fichiers à la racine.
2. Va dans **Settings → Pages**, source **Deploy from a branch**, branche `main`, dossier `/ (root)`.
3. Attends environ une minute : l'app est sur `https://<utilisateur>.github.io/<dépôt>/`.
4. Sur téléphone : menu du navigateur → **Ajouter à l'écran d'accueil**.
5. Mode TV : ouvre `…/?mode=tv` (ou touche `T`, ou bouton **TV**).

## Synchro multi-appareils (Gist privé)

1. Sur <https://gist.github.com>, crée un Gist **secret** avec un fichier `meal-planner.json` contenant `{}`. Copie son identifiant (la fin de l'URL).
2. Sur GitHub : **Settings → Developer settings → Personal access tokens → Fine-grained tokens**. Crée un token avec uniquement la permission **Gists : Read and write**.
3. Dans l'app : **⚙ Paramètres**, colle le **Gist ID** et le **token**, puis **Enregistrer**.
4. Répète l'étape 3 sur chaque appareil (téléphone, PC, PC relié à la TV) avec le même Gist. Sur la TV, ouvre le lien du bouton **Copier le lien TV** (`?mode=tv`).

Le token n'est stocké que dans le `localStorage` du navigateur, jamais dans le code ni dans le Gist. La version la plus récente (`updatedAt`) l'emporte. L'app récupère le Gist au retour sur l'onglet, puis toutes les 60 s (15 s en mode TV). Chaque modification est envoyée 1,5 s après la dernière édition.

## Raccourcis

`J` jour, `W` semaine, `T` mode TV, `←` `→` changer de jour, `Échap` fermer, `Ctrl+Z` annuler.

## Secours

Si le chargement de `default-data.json` échoue (ouverture en `file://`), un jeu minimal intégré prend le relais. **Paramètres → Réinitialiser** recharge les données par défaut ; **Exporter / Importer** sauvegarde au format JSON.
