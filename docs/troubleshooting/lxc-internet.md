---
title: Un container LXC n’accède pas à Internet
description: Rétablir le routage, le masquerade et la passerelle d’un container qui n’accède pas à Internet.
---

# Un container LXC n’accède pas à Internet

::: info Point de départ

Le container doit être démarré et attaché au bridge prévu. Le diagnostic suit le
chemin réel du paquet : interface du container, passerelle, routage de l’hôte,
forward nftables, masquerade, puis DNS.

:::

Symptômes typiques :

```text
apt update
Err:1 http://deb.debian.org/debian trixie InRelease
  Connection timed out

pct exec <ct-id> -- ping -c 2 8.8.8.8
timeout, pas de réponse
```

## 1. Vérifier l’interface et la passerelle

Confirmer que le container est démarré :

```bash
pct status <ct-id>
```

Afficher son adresse sur `eth0` :

```bash
pct exec <ct-id> -- ip -br address show dev eth0
```

Afficher sa route par défaut :

```bash
pct exec <ct-id> -- ip route show default
```

Le container doit avoir une adresse dans `<lxc-subnet>` et une route
`default via <lxc-gateway>`. Corrigez sa configuration réseau avant de continuer
si l’un de ces éléments manque.

## 2. Vérifier le forwarding de l’hôte

Lire l’état du forwarding IPv4 :

```bash
sysctl net.ipv4.ip_forward
```

Le résultat doit être `1`. Sinon, l’activer immédiatement :

```bash
sysctl -w net.ipv4.ip_forward=1
```

Puis recharger la configuration persistante :

```bash
sysctl --system
```

Vérifiez aussi que `/etc/sysctl.d/99-shma-routing.conf` contient
`net.ipv4.ip_forward=1`.

## 3. Vérifier le forward sortant

Inspecter la chaîne `forward` :

```bash
nft list ruleset | grep -A10 "chain forward"
```

La règle `iifname "<lxc-bridge>" oifname "<public-interface>" accept` doit être présente.

## 4. Vérifier le masquerade

Rechercher la règle NAT de masquerade :

```bash
nft list ruleset | grep masquerade
```

La chaîne `postrouting` doit contenir la règle basée sur `<public-interface>` et
`<lxc-subnet>`.

## 5. Distinguer accès Internet et DNS

Tester d’abord une adresse IP publique depuis le container :

```bash
pct exec <ct-id> -- ping -c 2 1.1.1.1
```

Puis tester la résolution DNS :

```bash
pct exec <ct-id> -- getent hosts deb.debian.org
```

Si le ping réussit mais pas `getent`, le routage fonctionne : corrigez le DNS du
container au lieu de modifier nftables.

## Résultat attendu et étape suivante

Valider enfin une requête HTTPS complète :

```bash
pct exec <ct-id> -- curl -I https://deb.debian.org
```

Une réponse HTTP confirme que la passerelle, le forwarding, le forward, le
masquerade et le DNS fonctionnent ensemble.
