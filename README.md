# Self-Hosted Modular Architecture

SHMA est une documentation VitePress pour construire une base d’hébergement
auto-hébergée, modulaire, sécurisée et reproductible sur Debian 13.

Le guide couvre Proxmox VE, les containers LXC, le routage nftables, l’accès
privé Tailscale, l’exposition HTTPS par Caddy, les réseaux de projets et la
restauration.

## Documentation

Site publié : <https://olegueyan.github.io/SHMA/>

## Développement local

Prérequis : Node.js 20 ou supérieur. Le projet et la CI utilisent Node.js 24.

VitePress est épinglé sur `2.0.0-alpha.17` : la branche stable `1.6.4`
dépend d’une version de Vite concernée par plusieurs avis de sécurité. Toute
mise à jour de cette préversion doit conserver un `npm audit` sans alerte.

```bash
npm install
```

```bash
npm run dev
```

Le serveur de développement est disponible sur `http://localhost:5173/SHMA/`.

### Convention des chemins

Les fichiers, dossiers et slugs publics utilisent uniquement des noms anglais. Les
titres, la navigation et le contenu affiché restent en français. Toute nouvelle page
doit respecter cette séparation entre chemin technique et texte éditorial.

## Validation

```bash
npm run typecheck
npm run build
npm run preview
```

La recherche locale est générée pendant le build et se teste avec
`npm run preview`. Le résultat statique se trouve dans
`docs/.vitepress/dist`.

## Publication

Les pull requests exécutent le typecheck et le build. Un push sur `main`
déploie le site sur GitHub Pages via `.github/workflows/deploy-docs.yml`.

Dans les paramètres du dépôt GitHub, la source Pages doit être
**GitHub Actions**.

Le fichier `shma.pdf` reste une référence locale de migration et n’est pas
intégré au site publié.

## Licence

MIT
