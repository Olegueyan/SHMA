---
title: Une route Tailscale ne joint pas un container
description: Vérifier l’annonce, l’approbation et le forward d’une route Tailscale vers un container.
---

# Une route Tailscale ne joint pas un container

::: info Point de départ

Prouvez d’abord que le service répond depuis l’hôte Proxmox. Si ce test échoue,
le problème appartient au service ou au bridge LXC, pas à Tailscale.

:::

Symptôme typique :

```text
curl http://10.10.20.11:<port>
curl: (28) Connection timed out after 30000 milliseconds
```

## 1. Tester le service depuis l’hôte

Joindre directement le service :

```bash
curl "http://<service-ip>:<port>"
```

Cette requête doit réussir avant de continuer.

## 2. Vérifier l’annonce de la route

Inspecter l’état Tailscale :

```bash
tailscale status
```

Si `<lxc-subnet>` n’apparaît pas comme route annoncée, l’annoncer de nouveau :

```bash
tailscale up --advertise-routes=<lxc-subnet>
```

::: info Approbation obligatoire

L’annonce ne suffit pas. La route doit être approuvée dans la console
d’administration Tailscale avant d’être utilisée par les postes du tailnet.

:::

## 3. Vérifier l’approbation et la propagation

Dans la console d’administration Tailscale, confirmez que `<lxc-subnet>` est
approuvé pour l’hôte Proxmox. Sur le poste administrateur, vérifiez ensuite que la
route est reçue :

```bash
tailscale status
```

Après une approbation, attendez 30 à 60 secondes avant de conclure à un échec.

## 4. Vérifier le forward Tailscale

Lister les règles nftables liées à Tailscale :

```bash
nft list ruleset | grep tailscale0
```

Le ruleset doit autoriser l’aller `tailscale0 → <lxc-bridge>` et le retour
`<lxc-bridge> → tailscale0`.

## 5. Tester depuis le poste administrateur

Depuis un poste connecté au tailnet, joindre le service :

```bash
curl "http://<service-ip>:<port>"
```

## Résultat attendu et étape suivante

Le service doit répondre depuis l’hôte et depuis le poste administrateur. Si seul
le second test échoue, le défaut se trouve dans l’annonce, l’approbation, la
propagation de route ou le forward `tailscale0 → <lxc-bridge>`.
