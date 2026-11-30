# Feuille de match handball

Application web (React + Vite + Tailwind) pour suivre des matchs de handball en direct au bord du terrain : score, buteur(euse)s, pénaltys, gardien(ne) par tiers-temps, graphique des buteur(euse)s, récapitulatif copiable.

## Confidentialité

Le code source et le fichier `players.example.json` sont **100% génériques** : aucune équipe, aucun prénom, aucun numéro n'y figure. Chaque appareil configure son équipe et sa liste de joueur(euse)s via le JSON d'import (carte « Buteur(euse)s » → « Importer / exporter la configuration »), stocké uniquement dans le localStorage du navigateur. Publier ce dépôt en public ne divulue donc aucune donnée personnelle. **Ne committez jamais votre vrai JSON de joueur(euse)s dans un dépôt public.**

## Configuration (équipe + joueur(euse)s)

Format du JSON d'import (voir `players.example.json`) :

```json
{
  "team": "Mon équipe",
  "players": [
    { "name": "Prénom", "number": "14" }
  ]
}
```

Un simple tableau `[{"name":"Prénom","number":"14"}, ...]` est aussi accepté (l'équipe reste inchangée). « Exporter la configuration actuelle » régénère ce JSON pour le transférer d'un appareil à l'autre.

## Développement local

```bash
npm install
npm run dev      # serveur de dev sur http://localhost:5173
npm run build    # build de production dans dist/
npm run preview  # prévisualiser le build
```

## Déploiement (GitHub Pages)

Le dépôt contient un workflow GitHub Actions (`.github/workflows/deploy.yml`) : chaque push sur `main` build l'app et la publie sur GitHub Pages. Il faut activer Pages en mode « GitHub Actions » (Settings → Pages → Build and deployment → Source : GitHub Actions). L'URL publique est ensuite de la forme `https://<owner>.github.io/<repo>/`.

## Structure

- `src/App.jsx` — composant principal de l'application
- `src/main.jsx`, `src/index.css` — point d'entrée et styles (Tailwind v4)
- `vite.config.js` — config Vite (base `./` pour fonctionner en sous-chemin GitHub Pages)
- `players.example.json` — exemple de configuration générique à personnaliser
