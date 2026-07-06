---
title: Créer et gérer un service
description: Créer un container applicatif, l’administrer sans SSH et lancer un service systemd.
---

# Créer et gérer un service

## Créer un container

<p class="table-caption">Paramètres du container de service</p>

| Variable | Rôle | Exemple |
| --- | --- | --- |
| `<ct-id>` | Identifiant Proxmox du container | `110` |
| `<service-name>` | Nom du service et du compte systemd | `api` |
| `<service-ip>` | IP privée du container | `10.10.20.10` |
| `<service-port>` | Port interne du service | `3000` |

Créer le LXC applicatif sur son bridge de projet :

```bash
pct create <ct-id> local:vztmpl/<debian-13-template> \
  --hostname <service-name> \
  --cores 1 \
  --memory 1024 \
  --rootfs local-lvm:16 \
  --net0 name=eth0,bridge=vmbr1,ip=<service-ip>/24,gw=<lxc-gateway> \
  --unprivileged 1 \
  --features nesting=1
```

Démarrer le container :

```bash
pct start <ct-id>
```

Contrôler son état :

```bash
pct status <ct-id>
```

Chaque service reçoit son container, son IP et ses ressources. Il ne devient public
que si Caddy possède une route vers lui.

## Administrer sans exposer SSH

Entrer dans le container depuis l’hôte :

```bash
pct enter <ct-id>
```

Actualiser APT du container sans y entrer :

```bash
pct exec <ct-id> -- apt update
```

Contrôler un service du container depuis l’hôte :

```bash
pct exec <ct-id> -- systemctl status <service>
```

`pct enter` et `pct exec` suffisent pour administrer un container depuis Proxmox.
SSH dans les LXC devient optionnel et, s’il existe, doit rester privé.

## Installer un service systemd

<p class="table-caption">Commande exécutée par le service systemd</p>

| Variable | Rôle | Exemple |
| --- | --- | --- |
| `<binary-or-command>` | Exécutable lancé par systemd | `/opt/api/server` |

Les commandes suivantes se lancent **dans le container**.

Créer l’utilisateur système du service :

```bash
useradd --system --home /opt/<service-name> --shell /usr/sbin/nologin <service-name>
```

Créer son répertoire applicatif :

```bash
install -d -o <service-name> -g <service-name> /opt/<service-name>
```

Créer l’unité systemd :

```bash
nano /etc/systemd/system/<service-name>.service
```

Décrire le service et sa relance automatique :

```ini [/etc/systemd/system/<service-name>.service]
[Unit]
Description=<service-name>
After=network-online.target
Wants=network-online.target

[Service]
User=<service-name>
Group=<service-name>
WorkingDirectory=/opt/<service-name>
ExecStart=/opt/<service-name>/<binary-or-command>
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

### Lire l’unité systemd

- `[Unit]` décrit l’ordre de démarrage. `network-online.target` demande un réseau
  configuré avant de lancer l’application.
- `[Service]` définit le compte non privilégié, le répertoire de travail et la
  commande réellement exécutée par `ExecStart`.
- `Restart=always` relance le processus après un arrêt ; `RestartSec=3` évite une
  boucle de redémarrage immédiate qui saturerait les logs.
- `[Install]` rattache le service au démarrage normal du container lorsque
  `systemctl enable` est exécuté.

Le compte `<service-name>` n’a pas de shell interactif. L’application est ainsi
isolée de `root` et ne peut écrire que dans les chemins dont ce compte est propriétaire.

Recharger les unités systemd :

```bash
systemctl daemon-reload
```

Activer et démarrer le service :

```bash
systemctl enable --now <service-name>
```

Contrôler le service :

```bash
systemctl status <service-name>
```

## Diagnostiquer un service

Dans le container, contrôler l’état systemd :

```bash
systemctl status <service-name>
```

Lire les logs applicatifs :

```bash
journalctl -u <service-name> -n 100 --no-pager
```

Lister les ports écoutés :

```bash
ss -lntp
```

Tester la boucle locale du service :

```bash
curl "http://127.0.0.1:<service-port>"
```

Puis, depuis l’hôte, inspecter l’écoute via `pct exec` :

```bash
pct exec <ct-id> -- ss -lntp
```

Tester l’IP privée du service depuis l’hôte :

```bash
curl "http://<service-ip>:<service-port>"
```

Ajoutez une route Caddy uniquement lorsque le service répond à la fois dans le
container et depuis l’hôte.

## Cycle de vie

Lister les containers :

```bash
pct list
```

Afficher la configuration d’un container :

```bash
pct config <ct-id>
```

Redémarrer le container :

```bash
pct reboot <ct-id>
```

Arrêter proprement le container :

```bash
pct shutdown <ct-id>
```

Forcer l’arrêt si nécessaire :

```bash
pct stop <ct-id>
```

::: danger Suppression définitive

`pct destroy` supprime le container. Ne l’utilisez qu’après sauvegarde et confirmation
explicite de l’identifiant ciblé.

:::

Arrêter le container avant suppression :

```bash
pct shutdown <ct-id>
```

Détruire le container :

```bash
pct destroy <ct-id>
```
