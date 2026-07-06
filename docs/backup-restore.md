---
title: Sauvegarder et restaurer
description: Sauvegarder les LXC et la configuration critique, puis valider une restauration.
---

# Sauvegarder et restaurer

## Variables

<p class="table-caption">Paramètres de sauvegarde et de restauration</p>

| Variable | Rôle | Exemple |
| --- | --- | --- |
| `<backup-storage>` | Stockage Proxmox cible | `local`, `pbs`, `backup-nfs` |
| `<backup-file>` | Archive à restaurer | `vzdump-lxc-110-...tar.zst` |

## Sauvegarder un container

Créer une sauvegarde Proxmox compressée du container :

```bash
vzdump <ct-id> --mode snapshot --compress zstd --storage <backup-storage>
```

Le mode `snapshot` limite l’interruption lorsque le stockage le permet.

## Archiver la configuration de l’hôte

Créer une archive des fichiers de configuration critiques :

```bash
tar -czf shma-host-config.tar.gz \
  /etc/network/interfaces \
  /etc/nftables.conf \
  /etc/sysctl.d/99-shma-routing.conf \
  /etc/ssh/sshd_config.d \
  /etc/pve
```

::: danger Conserver une copie hors machine

Déplacez les sauvegardes LXC et l’archive de configuration sur un stockage externe.
Une sauvegarde présente uniquement sur l’hôte protégé n’est pas une sauvegarde suffisante.

:::

## Restaurer un container

Restaurer l’archive dans un container :

```bash
pct restore <ct-id> <backup-file> --storage local-lvm
```

Démarrer le container restauré :

```bash
pct start <ct-id>
```

Contrôler son état :

```bash
pct status <ct-id>
```

## Contrôles post-restauration

Lister les containers présents :

```bash
pct list
```

Contrôler le service restauré depuis l’hôte :

```bash
pct exec <ct-id> -- systemctl status <service>
```

Vérifier que le firewall est toujours en place :

```bash
nft list ruleset
```

Vérifier le réseau privé Tailscale :

```bash
tailscale status
```

::: info Principe — Restaurabilité

Un service SHMA est réellement maîtrisé lorsque son container, ses données
persistantes et sa configuration peuvent être restaurés sur une autre machine
Debian 13 compatible.

:::
