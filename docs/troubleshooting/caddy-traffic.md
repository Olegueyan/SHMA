---
title: Caddy ne reçoit pas le trafic public
description: Vérifier le DNAT, le forward et l’écoute de Caddy quand le trafic public n’arrive pas.
---

# Caddy ne reçoit pas le trafic public

::: info Point de départ

Le container proxy doit être démarré. Le diagnostic part de Caddy et remonte vers
Internet : service, accès direct depuis l’hôte, forward, DNAT, puis DNS public.

```bash
pct status <proxy-ct-id>
```

:::

Symptôme typique :

```text
curl -I https://<public-domain>
curl: (7) Failed to connect to <public-domain> port 443: Connection refused
```

## 1. Vérifier le service et l’écoute de Caddy

Confirmer que Caddy est actif dans son container :

```bash
pct exec <proxy-ct-id> -- systemctl is-active caddy
```

Inspecter les ports écoutés :

```bash
pct exec <proxy-ct-id> -- ss -lntp | grep -E ':80|:443'
```

Caddy doit être actif et écouter sur `80` et `443`. Tant que ce contrôle échoue,
ne modifiez pas le DNAT de l’hôte.

## 2. Tester le proxy depuis l’hôte

Joindre directement le proxy :

```bash
curl -v "http://<proxy-ip>"
```

Si ce test échoue, contrôlez l’adresse du container, son bridge et les logs Caddy.
S’il réussit, le service et le chemin privé hôte → proxy fonctionnent.

## 3. Vérifier le forward vers le proxy

Rechercher les règles liées au proxy :

```bash
nft list ruleset | grep <proxy-ip>
```

La chaîne `forward` doit accepter `<proxy-ip>` sur `80/443`.

## 4. Vérifier nftables et le DNAT

Contrôler que nftables est actif :

```bash
systemctl status nftables
```

Rechercher la règle DNAT vers le proxy :

```bash
nft list ruleset | grep dnat
```

Si la règle manque, corrigez `/etc/nftables.conf`, puis validez le ruleset :

```bash
nft -c -f /etc/nftables.conf
```

Recharger nftables :

```bash
systemctl reload nftables
```

::: info DNAT et forward sont solidaires

Une traduction dans `prerouting` sans règle `forward` correspondante est bloquée
silencieusement par la politique `drop`.

:::

## 5. Vérifier le DNS et l’accès public

Résoudre le domaine depuis un poste extérieur :

```bash
getent ahostsv4 <public-domain>
```

L’adresse retournée doit être l’IP publique de l’hôte. Tester ensuite HTTPS :

```bash
curl -I "https://<public-domain>"
```

## Résultat attendu et étape suivante

Le domaine doit résoudre vers l’hôte et répondre en HTTPS avec un code `2xx` ou
une redirection `3xx` attendue. Si Caddy répond directement mais pas publiquement,
le défaut reste limité au forward, au DNAT ou au DNS public.
