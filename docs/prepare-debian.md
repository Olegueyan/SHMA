---
title: Préparer Debian 13
description: Préparer l’hôte Debian, le compte administrateur et sa clé SSH dédiée.
---

# Préparer Debian 13

## Variables de l’hôte

Les chevrons `<>` indiquent une valeur à remplacer selon l’environnement cible.

<p class="table-caption">Valeurs utilisées pendant la préparation de l’hôte</p>

| Variable | Rôle | Exemple |
| --- | --- | --- |
| `<host-public-id>` | IP publique, nom DNS ou identifiant fourni au démarrage | `203.0.113.10` |
| `<bootstrap-user>` | Compte initial disposant de `root` ou `sudo` | `debian` |
| `<hostname>` | Nom de l’hôte Debian / Proxmox | `shma-node` |
| `<admin-user>` | Compte d’administration Linux dédié | `admin` |
| `<admin-key-path>` | Chemin local de la clé SSH SHMA | `~/.ssh/shma_admin_ed25519` |
| `<public-interface>` | Interface réseau connectée à Internet | `ens3` |

L’**hôte** désigne la machine distante Debian qui deviendra le serveur Proxmox.
Le **poste administrateur** désigne la machine depuis laquelle les connexions SSH
sont lancées.

## Connexion initiale

Utiliser l’accès fourni par l’hébergeur ou la console locale.

Depuis le poste admin, ouvrir la connexion initiale vers l’hôte :

```bash
ssh <bootstrap-user>@<host-public-id>
```

Confirmer que le compte initial peut élever ses privilèges :

```bash
sudo -v
```

Ouvrir un shell administrateur pour la suite :

```bash
sudo -i
```

Les commandes système suivantes sont à lancer dans ce shell privilégié, ou avec
`sudo` selon la politique de la machine.

## Mettre Debian à jour

Recharger les index de paquets :

```bash
apt update
```

Appliquer les mises à jour disponibles :

```bash
apt full-upgrade -y
```

Installer les outils du socle :

```bash
apt install -y curl wget ca-certificates gnupg vim sudo openssh-server nftables
```

<p class="table-caption">Paquets installés sur l’hôte Debian</p>

| Paquet | Utilité dans SHMA |
| --- | --- |
| `curl`, `wget` | Télécharger des clés, dépôts et scripts en HTTPS. |
| `ca-certificates` | Vérifier les certificats TLS des dépôts et services distants. |
| `gnupg` | Convertir et vérifier les clés de signature des dépôts APT. |
| `vim` | Modifier localement les fichiers de configuration. |
| `sudo` | Déléguer l’administration au compte `<admin-user>` sans utiliser directement `root`. |
| `openssh-server` | Fournir l’accès d’administration distant, ensuite limité aux clés et à Tailscale. |
| `nftables` | Filtrer les flux, router les containers et appliquer le DNAT/NAT du socle. |

Ces paquets forment le socle de gestion. Ils n’installent encore ni Proxmox, ni
Caddy, ni application métier.

Redémarrer l’hôte pour appliquer un éventuel nouveau noyau :

```bash
reboot
```

## Préparer la clé SSH

La clé d’administration se génère sur le poste administrateur, jamais sur l’hôte.
La clé privée reste sur ce poste ; seule la clé publique rejoint `authorized_keys`.
Une phrase de passe est recommandée.

::: info À noter — Clé dédiée

Utiliser une clé propre à SHMA évite de mélanger cet accès avec une identité personnelle
ou professionnelle existante.

:::

Sur le **poste administrateur**, générer la paire Ed25519 puis afficher la clé publique :

::: code-group

```bash [macOS ou Linux]
ssh-keygen -t ed25519 -a 100 -f <admin-key-path> -C "shma-admin"
cat <admin-key-path>.pub
```

```powershell [Windows PowerShell]
ssh-keygen -t ed25519 -a 100 -f "$env:USERPROFILE\.ssh\shma_admin_ed25519" -C "shma-admin"
Get-Content "$env:USERPROFILE\.ssh\shma_admin_ed25519.pub"
```

:::

::: danger Clé générée au mauvais endroit

Si la paire a été créée sur l’hôte, ne l’utilisez pas comme clé administrateur.
Regénérez-la depuis le poste administrateur, copiez uniquement la clé publique,
puis supprimez la paire créée par erreur sur l’hôte.

:::

## Créer le compte administrateur

Créer le compte d’administration dédié :

```bash
adduser <admin-user>
```

Lui accorder l’accès `sudo` :

```bash
usermod -aG sudo <admin-user>
```

Créer son répertoire `.ssh` avec les bons droits :

```bash
install -d -m 700 -o <admin-user> -g <admin-user> /home/<admin-user>/.ssh
```

Créer le fichier `authorized_keys` :

```bash
touch /home/<admin-user>/.ssh/authorized_keys
```

Attribuer le fichier au compte admin :

```bash
chown <admin-user>:<admin-user> /home/<admin-user>/.ssh/authorized_keys
```

Restreindre ses permissions à `600` :

```bash
chmod 600 /home/<admin-user>/.ssh/authorized_keys
```

Ouvrir le fichier pour y coller la clé publique :

```bash
nano /home/<admin-user>/.ssh/authorized_keys
```

Le fichier reçoit une ligne publique complète issue de `<admin-key-path>.pub` :

```text [/home/<admin-user>/.ssh/authorized_keys]
ssh-ed25519 AAAA... shma-admin
```

Les permissions `700` sur `.ssh` et `600` sur `authorized_keys` empêchent SSH de
refuser la clé pour cause de droits trop ouverts.

## Valider l’accès avant de fermer la session

Depuis le **poste admin**, tester strictement la clé SHMA (aucune autre méthode
d’authentification) :

```bash
ssh -i <admin-key-path> \
  -o IdentitiesOnly=yes \
  -o PreferredAuthentications=publickey \
  -o PasswordAuthentication=no \
  -o KbdInteractiveAuthentication=no \
  <admin-user>@<host-public-id>
```

Une fois connecté, valider `sudo` avec le nouveau compte :

```bash
sudo -v
```

`IdentitiesOnly=yes` empêche SSH d’essayer silencieusement d’autres clés de l’agent.
Les autres options forcent un test par clé publique uniquement. Le mot de passe
éventuellement demandé par `sudo -v` sert à l’élévation locale ; il ne réactive pas
l’authentification SSH par mot de passe.

Sur le poste admin, un alias simplifie les connexions suivantes :

```text
# ~/.ssh/config (poste administrateur)
Host shma-admin
  HostName <host-public-id>
  User <admin-user>
  IdentityFile <admin-key-path>
  IdentitiesOnly yes
```

Se connecter via l’alias :

```bash
ssh shma-admin
```

Puis passer administrateur :

```bash
sudo -i
```

Si le test échoue, tracer la négociation SSH depuis le **poste admin** pour voir
l’identité proposée :

```bash
ssh -vvv -i <admin-key-path> \
  -o IdentitiesOnly=yes \
  -o PreferredAuthentications=publickey \
  -o PasswordAuthentication=no \
  -o KbdInteractiveAuthentication=no \
  <admin-user>@<host-public-id>
```

La ligne `Offering public key` doit pointer vers `<admin-key-path>`.

::: danger Anti-verrouillage

Gardez la session initiale ou la console ouverte tant que la clé et `sudo` ne sont
pas validés avec le nouveau compte.

:::

Après validation, la suite de l’installation se fait depuis `<admin-user>`.

Quitter la session de test :

```bash
exit
```

Depuis le poste admin, revenir avec l’alias administrateur :

```bash
ssh shma-admin
```

Ouvrir le shell privilégié :

```bash
sudo -i
```
