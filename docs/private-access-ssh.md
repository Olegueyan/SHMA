---
title: Accès privé et SSH
description: Installer Tailscale, router les réseaux LXC et fermer SSH au réseau public.
---

# Accès privé et SSH

## Installer Tailscale

Installer Tailscale via le script officiel :

```bash
curl -fsSL "https://tailscale.com/install.sh" | sh
```

Rejoindre le tailnet (SSH Tailscale désactivé, on garde OpenSSH) :

```bash
tailscale up --hostname=<hostname>-pve --ssh=false
```

<p class="table-caption">Adresse privée attribuée par Tailscale</p>

| Variable | Rôle | Exemple |
| --- | --- | --- |
| `<tailscale-ip>` | Adresse Tailscale privée de l’hôte | `100.x.y.z` |

Tailscale crée `tailscale0`, l’entrée privée de SHMA. SSH, l’interface Proxmox et
les dashboards privés passent par ce chemin. Le port UDP `41641` sert à établir le
tunnel ; `tailscale0` transporte ensuite le trafic authentifié par le tailnet.

Inspecter l’interface créée :

```bash
ip addr show tailscale0
```

Contrôler les membres du tailnet :

```bash
tailscale status
```

Afficher l’adresse Tailscale de l’hôte :

```bash
tailscale ip -4
```

La dernière commande doit retourner l’adresse `100.x.y.z` à utiliser comme
`<tailscale-ip>`.

Les règles nftables suivantes seront intégrées plus tard au ruleset complet ; elles
autorisent l’établissement du tunnel et le trafic privé, sans publier SSH ni Proxmox :

```text [/etc/nftables.conf — extrait Tailscale (intégré plus tard)]
iifname "tailscale0" accept
udp dport 41641 accept
```

## Rendre les réseaux LXC joignables

Pour atteindre un dashboard LXC depuis le tailnet, le poste administrateur doit
connaître la route vers le réseau des containers. L’hôte Proxmox joue le rôle de
routeur entre Tailscale et les bridges LXC.

Annoncer le réseau LXC via Tailscale :

```bash
tailscale up \
  --hostname=<hostname>-pve \
  --ssh=false \
  --advertise-routes=<lxc-subnet>
```

Pour plusieurs projets, annoncez une liste comme
`10.10.10.0/24,10.10.20.0/24`.

::: danger Route non approuvée

`--advertise-routes` annonce la route mais ne l’active pas pour les postes du
tailnet. Approuvez-la dans l’administration Tailscale avant de tester les containers.

:::

Le couple de règles suivant autorise le trafic Tailscale ↔ bridge LXC. `iifname`
désigne l’interface par laquelle un paquet entre dans l’hôte ; `oifname` désigne
celle par laquelle il ressort. La première règle ouvre donc le trajet du tailnet
vers le sous-réseau LXC. La seconde ouvre le trajet retour du bridge vers Tailscale.

```text [/etc/nftables.conf — forward Tailscale vers un bridge LXC]
iifname "tailscale0" oifname "<lxc-bridge>" ip daddr <lxc-subnet> accept
iifname "<lxc-bridge>" oifname "tailscale0" accept
```

Pour plusieurs bridges, répétez le couple de règles par réseau :

```text [/etc/nftables.conf — exemple multi-bridges]
iifname "tailscale0" oifname "vmbr10" ip daddr 10.10.10.0/24 accept
iifname "vmbr10" oifname "tailscale0" accept

iifname "tailscale0" oifname "vmbr20" ip daddr 10.10.20.0/24 accept
iifname "vmbr20" oifname "tailscale0" accept
```

Valider la syntaxe du fichier nftables :

```bash
nft -c -f /etc/nftables.conf
```

Recharger nftables :

```bash
systemctl reload nftables
```

Contrôler l’état Tailscale :

```bash
tailscale status
```

## Tester les accès privés

Depuis le **poste admin**, tester SSH via l’adresse Tailscale :

```bash
ssh <admin-user>@<tailscale-ip>
```

L’interface Proxmox se consulte alors sur son URL privée :

```text
# URL privée Proxmox
https://<tailscale-ip>:8006
```

<ScopeBadge variant="private" /> Un dashboard interne se consulte directement par la route Tailscale approuvée :

```text
# Adresse privée d’un dashboard
http://<service-ip>:<dashboard-port>
```

## Durcir SSH

::: info Décision — Le firewall porte la restriction

SSH écoute normalement, mais nftables n’autorise le port `22` que depuis
`tailscale0`. Cette variante ne dépend pas de l’ordre de démarrage des services.

:::

Ouvrir le fichier de durcissement SSH :

```bash
nano /etc/ssh/sshd_config.d/99-shma.conf
```

Y placer une politique par clé, limitée au compte SHMA :

```text [/etc/ssh/sshd_config.d/99-shma.conf]
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
X11Forwarding no
AllowUsers <admin-user>
```

Côté firewall, seule l’interface Tailscale ouvre le port `22` :

```text [/etc/nftables.conf — input SSH privé uniquement]
iifname "tailscale0" tcp dport 22 accept
```

`PermitRootLogin no` interdit l’entrée directe comme `root`.
`PasswordAuthentication no` impose les clés et `AllowUsers <admin-user>` limite
SSH au compte SHMA. La règle nftables porte la restriction d’interface.

### Variante stricte avec ListenAddress

Cette variante lie SSH à l’adresse Tailscale précise :

```text [/etc/ssh/sshd_config.d/99-shma.conf — variante stricte]
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
X11Forwarding no
AllowUsers <admin-user>
ListenAddress <tailscale-ip>
```

::: danger Ordre de démarrage

Si SSH démarre avant que l’adresse Tailscale soit disponible, le service peut
échouer. Préférez nftables sauf si la politique de la machine impose un bind strict.

:::

Valider la configuration SSH avant de recharger :

```bash
sshd -t
```

Recharger le service SSH :

```bash
systemctl reload ssh
```

Depuis le **poste admin**, tester strictement la clé via Tailscale :

```bash
ssh -i <admin-key-path> \
  -o IdentitiesOnly=yes \
  -o PreferredAuthentications=publickey \
  -o PasswordAuthentication=no \
  -o KbdInteractiveAuthentication=no \
  <admin-user>@<tailscale-ip>
```

Toujours depuis le **poste admin**, vérifier que le mot de passe est bien refusé :

```bash
ssh -o PreferredAuthentications=password \
  -o PubkeyAuthentication=no \
  <admin-user>@<tailscale-ip>
```

::: danger Résultat obligatoire

Le second test doit échouer. S’il ouvre une session, le durcissement n’est pas terminé.

:::

## Traiter le compte initial

Après validation de `<admin-user>`, `<bootstrap-user>` ne doit plus être un chemin
d’administration SSH. `AllowUsers` l’exclut de SSH sans supprimer le compte Linux.

<ScopeBadge variant="optional" /> Pour un compte initial autre que `root`, retirez ses privilèges puis verrouillez son mot de passe.

Inspecter le compte initial :

```bash
id <bootstrap-user>
```

Retirer son appartenance au groupe `sudo` :

```bash
gpasswd -d <bootstrap-user> sudo
```

Verrouiller son mot de passe :

```bash
passwd -l <bootstrap-user>
```

Contrôler l’état du mot de passe :

```bash
passwd -S <bootstrap-user>
```

Ne lancez pas ces commandes si `<bootstrap-user>` vaut `root`. Pour `root`,
`PermitRootLogin no` bloque l’accès SSH direct sans supprimer le compte système.

::: danger Anti-verrouillage

Conservez la console ou la session initiale jusqu’à la réussite d’une nouvelle
connexion SSH via Tailscale.

:::
