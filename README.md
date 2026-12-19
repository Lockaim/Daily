# Planning repas : guide d'utilisation

Application statique (HTML, CSS, JavaScript purs), hébergée sur GitHub Pages. Les données restent d'abord dans votre navigateur, puis se synchronisent entre vos appareils via un Gist privé.

## 1. Les vues

| Vue | Usage | Raccourci |
|---|---|---|
| **Jour** | Téléphone : repas en cours ou prochain, statuts en un tap | `J` |
| **Semaine** | PC : grille 7 jours × 5 créneaux, glisser-déposer | `W` |
| **TV** | Écran de cuisine, 16:9 sans scroll, plein écran et veille bloquée | `T` ou `?mode=tv` |
| **Modèles / Prep** | Bibliothèque de repas et sessions de batch-prep | |
| **Courses** | Liste cochable par rayon | |

Autres raccourcis : `←` `→` changer de jour, `Échap` fermer, `Ctrl+Z` annuler.

## 2. Modifier un repas

- Cliquez sur une case (Semaine) ou touchez le titre d'un repas (Jour) : un panneau s'ouvre.
- Un ingrédient par ligne. Cliquez sur **Enregistrer** pour valider.
- Boutons **Lu, Ma, Me…** : copient le repas vers le même créneau d'un autre jour.
- Dans la vue Semaine : glissez une case sur une autre pour déplacer ou échanger. Cliquez sur la pastille colorée pour changer le statut (À faire, Préparé, Mangé, Sauté).

## 3. Ajouter des repas avec Gemini

1. Copiez le prompt ci-dessous dans Gemini (changez la première phrase selon vos besoins).
2. Copiez **uniquement** le bloc JSON de sa réponse.
3. Dans l'app : **⚙ Paramètres → Ajouter des repas (JSON de Gemini)**, collez, puis cliquez sur **Ajouter aux modèles et aux courses**.
4. Onglet **Modèles / Prep** : pour chaque repas, choisissez un jour et un créneau, puis **Ajouter au planning**.
5. Onglet **Courses** : **Compléter depuis le planning** ajoute les ingrédients qui manquent.

Les repas importés vont dans la bibliothèque, jamais directement dans le planning. Un repas contenant un ingrédient exclu porte un badge orange.

### Prompt pour Gemini

```
Tu es mon assistant de planification de repas. Propose-moi 5 repas (déjeuners ou dîners riches en protéines, faciles à préparer en batch).

Contraintes : zéro produit laitier (les alternatives végétales soja, avoine, amande et coco sont autorisées), zéro courgette et autres cucurbitacées, zéro poivron, piment et paprika.

Réponds UNIQUEMENT avec un bloc JSON valide, sans texte avant ni après, au format :
{
  "meals": [
    {"title": "Nom du repas", "ingredients": ["150 g poulet (dés)", "75 g riz basmati", "haricots verts"], "prepNote": "Conseil de préparation ou de cuisson", "storage": "frigo", "prepTimeMin": 15}
  ],
  "shop": [
    {"group": "Protéines & poisson", "name": "Poulet (dés)", "qty": "600 g"}
  ]
}

Règles :
- "storage" vaut exactement : frigo, congelo, placard ou minute.
- "prepTimeMin" est un nombre de minutes.
- Chaque ingrédient est une chaîne : quantité éventuelle, puis le nom de l'aliment (écris "thon aux olives (1 boîte)", pas "1 boîte de thon").
- "group" vaut exactement : Protéines & poisson, Pancakes, Féculents & légumes, Sans lactose & épicerie ou Collations.
- "shop" est la liste de courses regroupée pour tous les repas proposés, sans doublon.
```

Si vous ne voulez pas de liste de courses, supprimez le bloc `"shop"` avant de coller, ou ne l'utilisez pas.

## 4. Liste de courses

- Cochez les articles au fur et à mesure. **Tout décocher** remet la liste à zéro.
- **Copier la liste** donne un texte propre à coller dans Notes ou WhatsApp.
- Les articles dont le nom contient un ingrédient exclu portent un badge orange.

## 5. Garde-fou alimentaire et alertes

- Les ingrédients exclus et la liste blanche (par exemple « boisson d'avoine ») se règlent dans **⚙ Paramètres**. Le bandeau d'alerte prévient sans bloquer l'enregistrement.
- Quand vous passez un repas en **Préparé**, la date de préparation est remplie automatiquement. Un repas stocké au frigo depuis plus de 3 jours affiche un badge d'avertissement.
- Un repas stocké au congélateur affiche « Sortir la veille ».

## 6. Chaque semaine

Les statuts ne se remettent pas à zéro tout seuls. En début de semaine : **⚙ Paramètres → Nouvelle semaine (statuts à zéro)**, puis **Tout décocher** dans les courses.

## 7. Synchro et sauvegarde

- Chaque modification est enregistrée tout de suite dans le navigateur, puis envoyée au Gist 1,5 s après votre dernière édition.
- L'app relit le Gist quand vous revenez sur l'onglet, puis toutes les 60 s (15 s en mode TV).
- La version la plus récente gagne. Évitez de modifier le même planning sur deux appareils en même temps.
- Indicateur en haut : *Local uniquement*, *Synchronisé*, *Sync en cours…* ou *Erreur de synchro*. En cas d'erreur, vérifiez le Gist ID, le token (permission Gists en lecture et écriture) et le nom du fichier `meal-planner.json`.
- Le token n'est stocké que dans le navigateur de chaque appareil.
- **Exporter .json** fait une sauvegarde à garder de temps en temps.

## 8. Pièges à connaître

- **Restaurer le texte (remplace tout)** écrase l'ensemble de vos données. Pour ajouter des repas, utilisez uniquement la zone « Ajouter des repas ».
- **Réinitialiser** remet les données par défaut et remplace aussi la version du cloud. `Ctrl+Z` permet de revenir en arrière tant que la page n'est pas rechargée.
- Après une mise à jour des fichiers sur GitHub, rechargez avec `Ctrl+F5` pour éviter l'ancienne version en cache.

## Déploiement (rappel)

1. Poussez les 6 fichiers à la racine d'un dépôt GitHub.
2. **Settings → Pages**, source **Deploy from a branch**, branche `main`, dossier `/ (root)`.
3. Ouvrez `https://<utilisateur>.github.io/<dépôt>/`. Sur téléphone, utilisez **Ajouter à l'écran d'accueil**.
