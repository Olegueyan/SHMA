---
title: Installer Caddy
description: Installer Caddy dans un LXC dédié et publier la première route HTTPS.
---

# Installer le reverse proxy Caddy

## Télécharger un template Debian LXC

Mettre à jour le catalogue de templates :

```bash
pveam update
```

Repérer le template Debian 13 disponible :

```bash
pveam available | grep debian-13
```

Télécharger le template sur le stockage `local` :

```bash
pveam download local <debian-13-template>
```

<p class="table-caption">Paramètres du container proxy</p>

| Variable | Rôle | Exemple |
| --- | --- | --- |
| `<debian-13-template>` | Nom exact du template téléchargé | `debian-13-standard_...tar.zst` |
| `<proxy-ct-id>` | Identifiant Proxmox du container Caddy | `100` |

## Créer le container Caddy

Créer le LXC dédié au proxy :

```bash
pct create <proxy-ct-id> local:vztmpl/<debian-13-template> \
  --hostname shma-proxy \
  --cores 1 \
  --memory 512 \
  --rootfs local-lvm:8 \
  --net0 name=eth0,bridge=vmbr1,ip=<proxy-ip>/24,gw=<lxc-gateway> \
  --unprivileged 1 \
  --features nesting=1
```

Le container reçoit `<proxy-ip>`, destination du DNAT `80/443`.
`--unprivileged 1` réduit ses privilèges côté hôte.

Démarrer le proxy :

```bash
pct start <proxy-ct-id>
```

Entrer dans le container pour la suite :

```bash
pct enter <proxy-ct-id>
```

## Installer Caddy dans le container

Les commandes suivantes s’exécutent **dans le container** Caddy.

Actualiser APT :

```bash
apt update
```

Installer les prérequis du dépôt :

```bash
apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
```

<p class="table-caption">Paquets nécessaires au dépôt Caddy</p>

| Paquet | Utilité |
| --- | --- |
| `debian-keyring` | Fournit les clés officielles utilisées par Debian. |
| `debian-archive-keyring` | Permet à APT de vérifier les métadonnées des archives Debian. |
| `apt-transport-https` | Paquet de compatibilité ; APT gère déjà HTTPS nativement, mais les instructions du dépôt le conservent pour les images minimales. |
| `curl` | Télécharge la clé et la définition du dépôt stable Caddy. |

Ces paquets préparent APT ; ils ne démarrent aucun service réseau supplémentaire.

Installer la clé GPG du dépôt Caddy :

```bash
curl -1sLf "https://dl.cloudsmith.io/public/caddy/stable/gpg.key" \
  | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
```

Ajouter la source APT de Caddy :

```bash
curl -1sLf "https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt" \
  > /etc/apt/sources.list.d/caddy-stable.list
```

Rendre la clé lisible par APT :

```bash
chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg
```

Rendre la source lisible par APT :

```bash
chmod o+r /etc/apt/sources.list.d/caddy-stable.list
```

Actualiser APT avec le dépôt Caddy :

```bash
apt update
```

Installer Caddy :

```bash
apt install -y caddy
```

Le paquet `caddy` installe le binaire, le service systemd et le fichier
`/etc/caddy/Caddyfile`. Caddy devient le point d’entrée HTTP(S) : il obtient et
renouvelle les certificats TLS, puis transmet chaque requête au bon container avec
`reverse_proxy`. Aucune application métier n’est installée dans ce proxy.

## Déclarer une route publique

<p class="table-caption">Paramètres d’une route publique Caddy</p>

| Variable | Rôle | Exemple |
| --- | --- | --- |
| `<public-domain>` | Domaine public routé par Caddy | `app.example.invalid` |
| `<service-ip>` | IP privée du container ciblé | `10.10.20.10` |
| `<service-port>` | Port interne du service | `3000` |

Dans le container, ouvrir le Caddyfile :

```bash
nano /etc/caddy/Caddyfile
```

Déclarer la route vers le service à publier :

```text [/etc/caddy/Caddyfile]
<public-domain> {
    reverse_proxy <service-ip>:<service-port>
}
```

Le bloc commence par le nom DNS que Caddy doit servir. `reverse_proxy` désigne
l’adresse privée et le port de l’application cible. Caddy reçoit la connexion
publique, gère TLS, puis crée une nouvelle connexion interne vers ce service ; il
ne rend donc pas directement le port applicatif accessible depuis Internet.

Valider le Caddyfile avant rechargement :

```bash
caddy validate --config /etc/caddy/Caddyfile
```

Recharger Caddy :

```bash
systemctl reload caddy
```

Contrôler le service Caddy :

```bash
systemctl status caddy
```

## Diagnostiquer le proxy

Dans le container, lire les derniers logs Caddy :

```bash
journalctl -u caddy -n 100 --no-pager
```

Lister les ports écoutés :

```bash
ss -lntp
```

Les logs exposent les erreurs TLS, DNS ou reverse proxy. `ss` doit confirmer
l’écoute sur les ports attendus.

## Test de bout en bout

Depuis le **poste admin**, vérifier la résolution DNS :

```bash
dig <public-domain> +short
```

La réponse doit être l’IP publique de l’hôte. Une autre réponse est un problème DNS.

Toujours depuis le poste admin, tester la route HTTPS :

```bash
curl -I "https://<public-domain>"
```

- `200` ou `301` : la chaîne est opérationnelle.
- `502 Bad Gateway` : Caddy fonctionne mais ne joint pas le service.
- `000` ou `Connection refused` : le DNAT ne redirige probablement pas vers Caddy.

Vérifier que Proxmox répond bien via Tailscale :

```bash
curl -k "https://<tailscale-ip>:8006"
```

Puis vérifier qu’il ne répond **pas** sur l’adresse publique :

```bash
curl -k --max-time 5 "https://<host-public-id>:8006"
```

::: danger Proxmox répond publiquement

Le dernier test doit échouer ou expirer. S’il répond, recherchez une règle nftables
qui autorise `8006` hors de `tailscale0`.

:::

## Checklist de mise en service

- Le DNS public pointe vers l’IP de l’hôte.
- `curl -I https://<public-domain>` retourne `200` ou une redirection attendue.
- Proxmox répond sur `https://<tailscale-ip>:8006`.
- Proxmox ne répond pas sur `https://<host-public-id>:8006`.
- SSH répond via Tailscale et refuse le mot de passe.
