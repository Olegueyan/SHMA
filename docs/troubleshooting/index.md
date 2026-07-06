---
title: Dépannage Proxmox
description: Diagnostiquer pve-cluster, pveproxy, la sortie Internet LXC, le DNAT Caddy et les routes Tailscale.
---

# Dépannage Proxmox

Utilisez cette section dès qu’une vérification du guide échoue. Partez du symptôme
observé, vérifiez les prérequis indiqués, puis exécutez les contrôles dans l’ordre.
Un service dépendant ne doit jamais être réparé avant le composant qui le fournit.

::: info Une dépendance à la fois

Ne relancez pas plusieurs composants au hasard. Chaque diagnostic part du composant
le plus proche de la ressource nécessaire, confirme son état, puis remonte vers le
service visible par l’utilisateur.

:::

## Services Proxmox

Les services Proxmox ne sont pas indépendants. Vérifiez chaque niveau avant de
passer au suivant :

1. **Le hostname se résout vers l’adresse principale de l’hôte.**
   `hostname -f` doit retourner le nom complet du nœud et
   `getent hosts "$(hostname)"` doit retourner son IP principale, jamais
   `127.0.0.1` ou `127.0.1.1`. Proxmox utilise ce nom pour identifier le nœud ;
   une résolution incorrecte empêche `pve-cluster` de démarrer correctement.
2. **`pve-cluster` démarre `pmxcfs` et monte `/etc/pve`.**
   `systemctl is-active pve-cluster` doit répondre `active`. `pmxcfs` fournit le
   système de fichiers de configuration Proxmox ; sans lui, `/etc/pve` n’est pas
   utilisable et les autres services ne trouvent pas leur configuration.
3. **`/etc/pve/local` est disponible.**
   Ce chemin pointe vers la configuration propre au nœud courant, notamment ses
   certificats. Son absence signifie que le montage Proxmox n’est pas sain ; il
   ne faut alors ni régénérer les certificats ni tenter de réparer `pveproxy`.
4. **`pvedaemon` est actif.**
   Ce daemon fournit l’API locale qui exécute les opérations Proxmox. Une page de
   connexion ne suffit pas : sans `pvedaemon`, l’interface ne peut pas gérer les
   nœuds, les containers ou le stockage.
5. **`pveproxy`, déjà installé, peut charger ses certificats et démarrer.**
   Le service HTTPS lit notamment `/etc/pve/local/pve-ssl.key`. Une clé absente ou
   illisible peut empêcher le service de démarrer même si son paquet est installé.
6. **Le port `8006` est en écoute.**
   `ss -lntp | grep ':8006'` confirme que `pveproxy` accepte localement les
   connexions. L’accès depuis un poste administrateur dépend ensuite du chemin
   privé Tailscale et du firewall.

::: warning `pve-cluster` ne démarre pas

Choisissez ce diagnostic si `pve-cluster` est `failed`, si `pmxcfs` échoue ou si
`/etc/pve/local` est absent.

[Rétablir `pve-cluster` et `/etc/pve` →](/troubleshooting/pve-cluster)

:::

::: warning `pveproxy` est installé mais ne démarre pas

Choisissez ce diagnostic uniquement lorsque `pve-cluster`, `/etc/pve/local` et
`pvedaemon` sont déjà disponibles.

[Faire démarrer `pveproxy` et corriger ses certificats →](/troubleshooting/pveproxy)

:::

## Réseau des LXC

Vérifiez dans cet ordre : interface et passerelle du container, forwarding IPv4 de
l’hôte, règles `forward`, masquerade, puis résolution DNS.

::: warning Un container LXC n’accède pas à Internet

[Diagnostiquer la sortie Internet du container →](/troubleshooting/lxc-internet)

:::

## Exposition et accès

Pour un service public, partez du service Caddy et remontez vers le DNAT. Pour un
accès privé, prouvez d’abord que le service répond depuis l’hôte avant de contrôler
la route Tailscale.

::: warning Caddy ne reçoit pas le trafic public

[Contrôler Caddy, le forward et le DNAT →](/troubleshooting/caddy-traffic)

:::

::: warning Une route Tailscale ne joint pas un container

[Contrôler le service, la route et le forward Tailscale →](/troubleshooting/tailscale-route)

:::
