---
title: Câbler les containers
description: Isoler les projets sur des bridges dédiés et choisir entre service autonome et containers câblés.
---

# Câbler les containers

Chaque projet utilise soit un container autonome, soit un groupe de containers
câblés. Les deux modèles peuvent coexister sur le même hôte, mais pas sur le même
réseau interne.

::: info Principe — Séparation par réseau

Un projet isolé et un projet câblé ne partagent jamais leur bridge. Un sous-réseau
par projet limite les flux accidentels et garde le firewall lisible.

:::

## Réserver les réseaux projet

Plan recommandé :

<p class="table-caption">Plan d’adressage des projets</p>

| Projet | Bridge | Sous-réseau |
| --- | --- | --- |
| Service isolé A | `vmbr10` | `10.10.10.0/24` |
| Projet câblé B | `vmbr20` | `10.10.20.0/24` |
| Projet suivant | `vmbr30` | `10.10.30.0/24` |

Les seuls chemins communs doivent être Caddy pour le public, Tailscale pour le
privé, ou une règle inter-projets explicitement documentée.

Déclarer un bridge par projet dans `/etc/network/interfaces` :

```text [/etc/network/interfaces — bridges projet]
auto vmbr10
iface vmbr10 inet static
    address 10.10.10.1/24
    bridge-ports none
    bridge-stp off
    bridge-fd 0

auto vmbr20
iface vmbr20 inet static
    address 10.10.20.1/24
    bridge-ports none
    bridge-stp off
    bridge-fd 0
```

Redémarrer le réseau pour créer les bridges :

```bash
systemctl restart networking
```

Contrôler `vmbr10` :

```bash
ip link show vmbr10
```

Contrôler `vmbr20` :

```bash
ip link show vmbr20
```

Chaque bridge doit être `UP` avant le démarrage de ses containers.

## Modèle 1 — Container isolé

Un container isolé porte un service autonome, sans dépendance directe vers un autre
container. Il reste privé via Tailscale ou devient public par une route Caddy.

<IsolatedServiceDiagram />

Dans l’exemple, `service-a` utilise `10.10.10.10`, la passerelle `10.10.10.1`
et le bridge `vmbr10`.

Créer `service-a` sur `vmbr10` :

```bash
pct create 110 local:vztmpl/<debian-13-template> \
  --hostname service-a \
  --cores 1 \
  --memory 1024 \
  --rootfs local-lvm:16 \
  --net0 name=eth0,bridge=vmbr10,ip=10.10.10.10/24,gw=10.10.10.1 \
  --unprivileged 1
```

Démarrer `service-a` :

```bash
pct start 110
```

Contrôler `service-a` :

```bash
pct status 110
```

### Exposition publique

<ScopeBadge variant="public" /> Ajoutez cette route uniquement pour rendre le service accessible depuis Internet.

Déclarer la route publique dans le Caddyfile :

```text [/etc/caddy/Caddyfile — service-a]
<service-a-domain> {
    reverse_proxy 10.10.10.10:<service-port>
}
```

Chaîne suivie : `DNS → IP publique → DNAT nftables → Caddy → service-a`.

Entrer dans le proxy Caddy :

```bash
pct enter <proxy-ct-id>
```

Dans le container, valider la nouvelle route :

```bash
caddy validate --config /etc/caddy/Caddyfile
```

Recharger Caddy :

```bash
systemctl reload caddy
```

### Exposition privée

<ScopeBadge variant="private" /> Pour un outil interne, annoncez `10.10.10.0/24` dans Tailscale et autorisez `tailscale0 → vmbr10`.

Annoncer le réseau isolé via Tailscale :

```bash
tailscale up \
  --hostname=<hostname>-pve \
  --ssh=false \
  --advertise-routes=10.10.10.0/24
```

Autoriser le couple de règles Tailscale ↔ `vmbr10` :

```text [/etc/nftables.conf — accès privé vers vmbr10]
iifname "tailscale0" oifname "vmbr10" ip daddr 10.10.10.0/24 accept
iifname "vmbr10" oifname "tailscale0" accept
```

Le service se consulte alors depuis le tailnet :

```text
# Adresse privée depuis le tailnet
http://10.10.10.10:<private-port>
```

La chaîne privée est directe : `poste Tailscale → hôte → nftables → vmbr10 → service-a`.

## Modèle 2 — Containers câblés

Un projet câblé regroupe les composants qui doivent communiquer : front, back,
base, worker ou dashboard. Tous les autres projets restent sur leurs propres bridges.

<WiredProjectDiagram />

### Créer les containers

Créer le container `front` (201) :

```bash
pct create 201 local:vztmpl/<debian-13-template> \
  --hostname front \
  --cores 1 --memory 1024 --rootfs local-lvm:16 \
  --net0 name=eth0,bridge=vmbr20,ip=10.10.20.10/24,gw=10.10.20.1 \
  --unprivileged 1
```

Créer le container `back` (202) :

```bash
pct create 202 local:vztmpl/<debian-13-template> \
  --hostname back \
  --cores 1 --memory 1024 --rootfs local-lvm:16 \
  --net0 name=eth0,bridge=vmbr20,ip=10.10.20.11/24,gw=10.10.20.1 \
  --unprivileged 1
```

Créer le container `db` (203) :

```bash
pct create 203 local:vztmpl/<debian-13-template> \
  --hostname db \
  --cores 1 --memory 2048 --rootfs local-lvm:32 \
  --net0 name=eth0,bridge=vmbr20,ip=10.10.20.12/24,gw=10.10.20.1 \
  --unprivileged 1
```

Démarrer `front` :

```bash
pct start 201
```

Démarrer `back` :

```bash
pct start 202
```

Démarrer `db` :

```bash
pct start 203
```

### Entrées publiques

<ScopeBadge variant="public" /> Pour publier le front :

```text [/etc/caddy/Caddyfile — front public]
<app-domain> {
    reverse_proxy 10.10.20.10:3000
}
```

Les flux `front → back → db` restent internes à `vmbr20`.

<ScopeBadge variant="public" /> Caddy peut aussi publier l’API `back` sans exposer la base :

```text [/etc/caddy/Caddyfile — API publique]
<api-domain> {
    reverse_proxy 10.10.20.11:8080
}
```

Entrer dans le proxy Caddy :

```bash
pct enter <proxy-ct-id>
```

Dans le container, valider les routes du projet :

```bash
caddy validate --config /etc/caddy/Caddyfile
```

Recharger les routes du projet :

```bash
systemctl reload caddy
```

### Entrées privées

<ScopeBadge variant="private" /> Un dashboard administratif reste hors du Caddyfile.

Annoncer le réseau câblé via Tailscale :

```bash
tailscale up \
  --hostname=<hostname>-pve \
  --ssh=false \
  --advertise-routes=10.10.20.0/24
```

Si plusieurs réseaux doivent être privés, passez la liste complète dans la même
option, par exemple `10.10.10.0/24,10.10.20.0/24`.

Autoriser le couple de règles Tailscale ↔ `vmbr20` :

```text [/etc/nftables.conf — accès privé vers vmbr20]
iifname "tailscale0" oifname "vmbr20" ip daddr 10.10.20.0/24 accept
iifname "vmbr20" oifname "tailscale0" accept
```

Le dashboard se consulte alors depuis le tailnet :

```text
# Adresse privée du dashboard
http://10.10.20.11:<dashboard-port>
```

## Vérifier le câblage et l’isolation

Tester la liaison `front → back` :

```bash
pct exec 201 -- ping -c 2 10.10.20.11
```

Tester la liaison `back → db` :

```bash
pct exec 202 -- ping -c 2 10.10.20.12
```

Ces deux tests doivent réussir.

Tester l’isolation entre projets (`db` vers `service-a`) :

```bash
pct exec 203 -- ping -c 2 10.10.10.10
```

::: danger Résultat attendu : échec

`db` est sur `vmbr20` et `service-a` sur `vmbr10`. Si le ping réussit, recherchez
une règle nftables qui autorise le trafic entre les deux bridges.

:::

## Choisir la communication interne

<p class="table-caption">Méthodes de communication entre containers</p>

| Méthode | Usage |
| --- | --- |
| IP interne | Simple et explicite pour les petits déploiements. |
| DNS local | Utile lorsque les services changent ou sont recréés. |
| Reverse proxy interne | Centralise les flux HTTP entre containers. |
| Aucune communication | Choix par défaut pour les services indépendants. |

Commencez par les IP internes. Ajoutez du DNS ou un proxy interne uniquement
lorsque cela réduit réellement la complexité.
