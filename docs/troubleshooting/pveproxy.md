---
title: pveproxy est installé mais ne démarre pas
description: Diagnostiquer et démarrer pveproxy lorsque le service installé échoue au lancement.
---

# `pveproxy` est installé mais ne démarre pas

::: danger Prérequis obligatoires

Ne régénérez aucun certificat tant que `pve-cluster` n’est pas actif, que
`/etc/pve/local` est absent ou que `pvedaemon` ne fonctionne pas.

```bash
systemctl is-active pve-cluster
test -d /etc/pve/local && echo "/etc/pve/local disponible"
systemctl is-active pvedaemon
```

Si un contrôle échoue, commencez par [`pve-cluster` ne démarre pas](/troubleshooting/pve-cluster).

:::

Symptômes typiques :

```text
pveproxy.service: Failed
pveproxy.service: Main process exited
/etc/pve/local/pve-ssl.key: failed to load local private key
```

## 1. Confirmer l’erreur

Lire les logs récents de `pveproxy` :

```bash
journalctl -u pveproxy -n 80 --no-pager
```

## 2. Corriger les certificats s’ils bloquent le démarrage

Si les logs signalent une clé ou un certificat absent, illisible ou invalide,
régénérer les certificats Proxmox. Cette commande nécessite `/etc/pve` monté :

```bash
pvecm updatecerts --force
```

Redémarrer `pveproxy` :

```bash
systemctl restart pveproxy
```

Contrôler son état :

```bash
systemctl status pveproxy
```

Relire les logs pour confirmer la disparition de l’erreur :

```bash
journalctl -u pveproxy -n 40 --no-pager
```

::: danger Ordre de résolution

Ne régénérez jamais les certificats si `pve-cluster` est encore `failed`.
Rétablissez d’abord `/etc/pve` via [`pve-cluster` ne démarre pas](/troubleshooting/pve-cluster).

:::

## 3. Valider toute la chaîne Proxmox

Contrôler ensemble les services dont dépend l’interface :

```bash
systemctl is-active pve-cluster pvedaemon pveproxy
```

Vérifier que le proxy écoute sur le port privé `8006` :

```bash
ss -lntp | grep ':8006'
```

## Résultat attendu et étape suivante

Les trois services doivent être `active`. `pveproxy` doit rester démarré sans erreur
de certificat et le port `8006` doit être en écoute. Testez ensuite l’interface
depuis Tailscale sur `https://<tailscale-ip>:8006`.
