---
title: Comprendre SHMA
description: Principes, responsabilités et flux de l’architecture Self-Hosted Modular Architecture.
---


# Self-Hosted Modular Architecture

SHMA décrit une base d’hébergement à appliquer sur une machine **Debian 13 vierge**.
L’objectif est d’obtenir un hôte minimal, des services isolés dans des containers Linux,
une exposition publique centralisée et une administration privée.

::: info Invariant — Hôte minimal

L’hôte porte Debian 13, Proxmox VE, nftables, le routage, Tailscale et les outils
Proxmox. Aucun service métier n’est installé directement dessus.

:::

## Règles de base

- SSH public vers l’hôte est interdit.
- Proxmox sur le port `8006` reste privé.
- Caddy vit dans un container LXC dédié.
- Les services métier vivent dans des containers LXC.
- Les dashboards passent par Tailscale ou un réseau privé.
- Les APIs publiques passent par Caddy en HTTPS.
- Les secrets, IP réelles et domaines personnels ne sont jamais inscrits dans le guide.

## Schéma global

<ArchitectureDiagram />

<ScopeBadge variant="public" /> Internet ne voit que `80/443` sur l’hôte ; nftables les redirige vers Caddy, qui route vers les containers autorisés.

<ScopeBadge variant="private" /> SSH, Proxmox et les interfaces internes passent uniquement par Tailscale, jamais par l’adresse publique.

## Conception du socle

### Debian 13

Debian 13 est le point de départ portable. Le système ne porte pas les applications
finales : il fournit une base stable à Proxmox VE, au filtrage réseau et à l’accès privé.

### Proxmox VE

Proxmox VE orchestre les containers LXC, le stockage, les snapshots, les sauvegardes
et la restauration. Son interface d’administration n’est jamais publiée sur Internet.

### Tailscale

Tailscale appartient au socle d’administration. Il fournit le chemin privé vers SSH,
Proxmox et les dashboards qui ne doivent pas être exposés publiquement.

::: info Décision — Administration privée

Tailscale n’est pas un service métier dans SHMA. Il joue le même rôle structurel que
SSH ou le firewall.

:::

### Caddy

Caddy est le reverse proxy de référence. Il reçoit uniquement les flux `80/443`
redirigés par l’hôte, gère TLS et publie les routes autorisées. Il ne doit pas devenir
un container fourre-tout.

## Séparation des responsabilités

<p class="table-caption">Responsabilité de chaque composant</p>

| Élément | Responsabilité |
| --- | --- |
| Hôte Debian 13 | Base système, réseau, firewall et routage. |
| Proxmox VE | Création, exécution, sauvegarde et restauration LXC. |
| Tailscale | Accès privé d’administration. |
| Caddy LXC | Exposition HTTPS publique. |
| Service LXC | Application, API, dashboard, base ou worker. |

La suite du guide applique cette séparation dans l’ordre : préparer l’hôte,
installer Proxmox, fermer les accès publics, construire le réseau LXC, puis publier
uniquement les services nécessaires.

## Comment lire ce guide

Le guide se parcourt dans l’ordre du menu. Chaque page prépare la suivante : préparer
l’hôte Debian, installer Proxmox, ouvrir l’accès privé, poser le firewall et le
routage, publier via Caddy, puis créer et exploiter les services LXC.

Conventions employées dans toutes les pages :

- Les chevrons `<...>` marquent une valeur à remplacer par votre environnement
  (identifiant, IP, port, chemin).
- Par défaut, une commande se lance **sur l’hôte** Proxmox. Lorsqu’elle doit tourner
  ailleurs, la phrase le précise : *poste administrateur* ou *dans le container*.
- Les blocs qui montrent le **contenu d’un fichier** affichent son chemin dans un
  en-tête distinct. Le bouton de copie ne copie que le contenu à enregistrer.
- Les badges <ScopeBadge variant="public" /> public, <ScopeBadge variant="private" />
  privé et <ScopeBadge variant="optional" /> optionnel indiquent la portée d’une étape.

::: tip En cas d’échec

Si une commande ou une vérification ne donne pas le résultat attendu, ne forcez pas
l’étape suivante. Reportez-vous au [Dépannage](/troubleshooting/) : chaque diagnostic part
d’un symptôme précis (pve-cluster, pveproxy, sortie Internet LXC, DNAT Caddy, route Tailscale).

:::
