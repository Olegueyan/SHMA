---
title: pve-cluster ne démarre pas
description: Rétablir pmxcfs et le montage /etc/pve quand pve-cluster échoue.
---

# `pve-cluster` ne démarre pas

::: info Point de départ

Utilisez ce diagnostic lorsque `pve-cluster` est `failed`, lorsque `pmxcfs` échoue
ou lorsque `/etc/pve/local` n’existe pas. L’objectif est d’abord de restaurer le
montage `/etc/pve`, dont dépendent les autres services Proxmox.

:::

Symptômes typiques :

```text
pve-cluster.service: Failed
pmxcfs ... status=255/EXCEPTION
/etc/pve/local: No such file or directory
```

Ne lancez pas `pvecm updatecerts --force` à ce stade. Cette commande dépend de
`pve-cluster` et échouera tant que `pmxcfs` ne monte pas `/etc/pve`.

## 1. Lire l’erreur pmxcfs

Lire les logs récents de `pve-cluster` :

```bash
journalctl -u pve-cluster -n 120 --no-pager
```

Si les logs indiquent `Unable to resolve node name ... to a non-loopback IP address`,
corrigez la résolution locale du hostname.

## 2. Identifier le nom et l’IP

Afficher le hostname :

```bash
hostname
```

Lister les IPv4 globales de l’hôte :

```bash
ip -4 addr show scope global
```

Utilisez l’IPv4 principale de l’hôte. Le hostname Proxmox ne doit pas pointer vers
`127.0.0.1` ou `127.0.1.1`.

::: info Remarque — IP de l’hôte

Sur un VPS, utilisez l’adresse principale attribuée à la machine. Si elle change,
mettez à jour `/etc/hosts`, relancez `pve-cluster`, puis régénérez les certificats.

:::

Le fichier `/etc/hosts` doit associer le hostname à l’adresse principale :

```text [/etc/hosts — forme attendue]
127.0.0.1 localhost
<host-primary-ip> <hostname>.local <hostname>
```

## 3. Valider la résolution

Afficher le FQDN :

```bash
hostname -f
```

Résoudre le hostname local :

```bash
getent hosts "$(hostname)"
```

`getent` doit retourner l’adresse principale, jamais une adresse loopback.

## 4. Relancer le cluster

Redémarrer `pve-cluster` :

```bash
systemctl restart pve-cluster
```

Contrôler son état :

```bash
systemctl status pve-cluster
```

Vérifier le montage local :

```bash
ls -la /etc/pve/local
```

Le service doit être `active (running)` et `/etc/pve/local` doit exister.

Si l’erreur ne concerne pas le hostname, contrôler la présence de FUSE :

```bash
ls -l /dev/fuse
```

Charger le module FUSE si nécessaire :

```bash
modprobe fuse
```

## Résultat attendu et étape suivante

Valider les composants requis avant de poursuivre :

```bash
systemctl is-active pve-cluster
test -d /etc/pve/local && echo "/etc/pve/local disponible"
systemctl is-active pvedaemon
```

Les trois contrôles doivent réussir. Si `pvedaemon` reste inactif, lisez ses logs
avec `journalctl -u pvedaemon -n 80 --no-pager` avant de continuer.

Lorsque `pve-cluster`, `/etc/pve/local` et `pvedaemon` sont disponibles, passez à
[`pveproxy` est installé mais ne démarre pas](/troubleshooting/pveproxy) si l’interface Proxmox
reste inaccessible.
