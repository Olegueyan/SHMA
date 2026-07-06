---
title: Installer Proxmox VE
description: Ajouter le dépôt sans abonnement, installer Proxmox VE et valider ses services.
---

# Installer Proxmox VE

## Préparer le dépôt

Télécharger la clé GPG du dépôt Proxmox :

```bash
wget "https://enterprise.proxmox.com/debian/proxmox-release-trixie.gpg" \
  -O /usr/share/keyrings/proxmox-release-trixie.gpg
```

Déclarer le dépôt `pve-no-subscription` :

```bash
printf '%s\n' \
  'deb [signed-by=/usr/share/keyrings/proxmox-release-trixie.gpg] http://download.proxmox.com/debian/pve trixie pve-no-subscription' \
  > /etc/apt/sources.list.d/pve-install-repo.list
```

Contrôler la source APT ajoutée :

```bash
cat /etc/apt/sources.list.d/pve-install-repo.list
```

Le résultat doit être une ligne commençant par `deb` et contenant
`trixie pve-no-subscription`.

Désactiver la source enterprise moderne si elle est présente :

```bash
if [ -f /etc/apt/sources.list.d/pve-enterprise.sources ]; then
  mv /etc/apt/sources.list.d/pve-enterprise.sources \
    /etc/apt/sources.list.d/pve-enterprise.sources.disabled
fi
```

Désactiver aussi l’ancienne source enterprise (`.list`) :

```bash
if [ -f /etc/apt/sources.list.d/pve-enterprise.list ]; then
  mv /etc/apt/sources.list.d/pve-enterprise.list \
    /etc/apt/sources.list.d/pve-enterprise.list.disabled
fi
```

Vérifier qu’aucune source enterprise résiduelle ne subsiste :

```bash
grep -R "enterprise.proxmox.com" /etc/apt/sources.list /etc/apt/sources.list.d/*.list /etc/apt/sources.list.d/*.sources 2>/dev/null || true
```

La clé GPG vérifie les paquets. Le dépôt `pve-no-subscription` fournit Proxmox sans
abonnement ; une source enterprise active provoquerait un `401 Unauthorized` lors
de `apt update`.

## Installer les paquets

Actualiser les index APT avec le nouveau dépôt :

```bash
apt update
```

Installer Proxmox VE et ses dépendances :

```bash
apt install -y proxmox-ve postfix open-iscsi chrony
```

<p class="table-caption">Paquets installés pour Proxmox</p>

| Paquet | Rôle |
| --- | --- |
| `proxmox-ve` | Métapaquet qui installe le noyau Proxmox, l’hyperviseur, LXC, les outils `pve*` et l’interface web. |
| `postfix` | Transport des notifications système. Choisissez « local uniquement » si aucun relais mail n’est prévu. |
| `open-iscsi` | Client nécessaire pour rattacher un stockage iSCSI ; le conserver évite une dépendance manquante lors d’un ajout ultérieur. |
| `chrony` | Synchronise l’heure, indispensable à la validité des certificats et au fonctionnement cohérent des services Proxmox. |

Le métapaquet `proxmox-ve` entraîne l’installation de plusieurs dépendances. Ne
supprimez pas un paquet marqué comme automatiquement installé sans vérifier que le
métapaquet le requiert toujours.

## Vérifier l’installation

`pve-cluster` est le service fondation : il monte `/etc/pve` via `pmxcfs`. Tant
qu’il n’est pas sain, `pveproxy` ne peut pas charger ses certificats. Contrôlez-le
donc **en premier**.

Contrôler l’état de `pve-cluster` :

```bash
systemctl status pve-cluster
```

Vérifier que le système de fichiers Proxmox est monté :

```bash
ls -la /etc/pve/local
```

`pve-cluster` doit être `active (running)` et `/etc/pve/local` doit exister. Si
le service ne démarre pas, suivez [`pve-cluster` ne démarre pas](/troubleshooting/pve-cluster) avant de poursuivre.

Contrôler ensuite le proxy Proxmox :

```bash
systemctl status pveproxy
```

Contrôler le daemon Proxmox :

```bash
systemctl status pvedaemon
```

Afficher la version installée :

```bash
pveversion
```

`pveproxy` et `pvedaemon` doivent être `active (running)`. Les workers de
`pveproxy` ne doivent pas redémarrer en boucle et les logs ne doivent pas mentionner
`pve-ssl.key` ou `failed to load local private key`. `pveversion` doit afficher une
version cohérente avec Debian 13.

::: danger La vérification échoue

Passez au [dépannage Proxmox](/troubleshooting/), puis revenez ici seulement lorsque
`pve-cluster`, `pveproxy`, `pvedaemon` et `pveversion` sont propres.

:::

::: info Interface Proxmox

L’interface existe sur `https://<host>:8006`, mais elle ne doit pas rester exposée
publiquement. La section suivante la rend accessible par Tailscale.

:::
