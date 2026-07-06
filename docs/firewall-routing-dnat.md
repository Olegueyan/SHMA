---
title: Firewall, routage et DNAT
description: Créer le bridge LXC, activer le routage IPv4 et charger la politique nftables SHMA.
---

# Firewall, routage et DNAT

## Variables réseau

<p class="table-caption">Paramètres du réseau privé LXC</p>

| Variable | Rôle | Exemple |
| --- | --- | --- |
| `<lxc-bridge>` | Bridge privé des containers | `vmbr1` |
| `<lxc-subnet>` | Plage IP privée des containers | `10.10.0.0/24` |
| `<lxc-gateway>` | Adresse de l’hôte côté containers | `10.10.0.1` |
| `<proxy-ip>` | IP privée du container Caddy | `10.10.0.10` |

## Activer le routage IPv4

Déclarer le forwarding IPv4 de façon persistante :

```bash
cat > /etc/sysctl.d/99-shma-routing.conf <<'EOF'
net.ipv4.ip_forward=1
EOF
```

Appliquer immédiatement les paramètres sysctl :

```bash
sysctl --system
```

`net.ipv4.ip_forward=1` permet à l’hôte de faire transiter les flux entre les
réseaux LXC, Tailscale et l’interface publique.

## Créer le bridge privé

Ajoutez le bridge dans `/etc/network/interfaces` :

```text [/etc/network/interfaces — bridge vmbr1]
auto vmbr1
iface vmbr1 inet static
    address 10.10.0.1/24
    bridge-ports none
    bridge-stp off
    bridge-fd 0
```

`vmbr1` n’est attaché à aucune carte physique. L’hôte prend `10.10.0.1` et les
containers utilisent des adresses de `10.10.0.0/24`.

Redémarrer le réseau pour créer le bridge :

```bash
systemctl restart networking
```

Contrôler que le bridge est bien présent :

```bash
ip link show vmbr1
```

L’interface doit apparaître avec le statut `UP`. Si elle est absente, vérifiez
l’indentation des lignes `bridge-*` dans `/etc/network/interfaces`.

::: danger Redémarrage réseau sur un VPS

`systemctl restart networking` peut interrompre brièvement la connectivité.
Préparez la console KVM ou un accès hors bande. Un redémarrage complet peut aussi
créer le bridge au prochain boot.

:::

## Configurer nftables

`nftables` applique un **ruleset**, c’est-à-dire l’ensemble cohérent des tables,
chaînes et règles du firewall. La table `inet filter` décide quels paquets peuvent
atteindre l’hôte ou le traverser. La table `ip nat` réécrit certaines adresses pour
publier Caddy et permettre aux containers de sortir sur Internet.

Les valeurs entre chevrons doivent être remplacées avant le chargement. Conservez
une console ouverte : une mauvaise valeur pour `<public-interface>` ou une politique
`drop` incomplète peut couper l’accès distant.

Ouvrir la configuration nftables :

```bash
nano /etc/nftables.conf
```

Y déclarer la politique complète du socle SHMA :

```text [/etc/nftables.conf]
flush ruleset

table inet filter {
  chain input {
    type filter hook input priority 0; policy drop;
    iif lo accept
    ct state established,related accept
    iifname "tailscale0" accept
    udp dport 41641 accept
    tcp dport { 80, 443 } accept
    ip protocol icmp accept
  }

  chain forward {
    type filter hook forward priority 0; policy drop;
    ct state established,related accept
    iifname "tailscale0" oifname "<lxc-bridge>" ip daddr <lxc-subnet> accept
    iifname "<lxc-bridge>" oifname "tailscale0" accept
    iifname "<lxc-bridge>" oifname "<public-interface>" accept
    iifname "<public-interface>" oifname "<lxc-bridge>" ip daddr <proxy-ip> tcp dport { 80, 443 } accept
    iifname "<lxc-bridge>" oifname "<lxc-bridge>" accept
  }
}

table ip nat {
  chain prerouting {
    type nat hook prerouting priority -100;
    iifname "<public-interface>" tcp dport { 80, 443 } dnat to <proxy-ip>
  }

  chain postrouting {
    type nat hook postrouting priority 100;
    oifname "<public-interface>" ip saddr <lxc-subnet> masquerade
  }
}
```

### Lecture du ruleset

<p class="table-caption">Rôle de chaque élément nftables</p>

| Élément | Ce qu’il contrôle | Effet dans SHMA |
| --- | --- | --- |
| `flush ruleset` | Supprime les règles déjà chargées avant d’appliquer ce fichier. | Évite qu’une ancienne règle contredise la politique documentée. |
| `table inet filter` | Regroupe le filtrage IPv4 et IPv6. | Centralise les décisions d’autorisation et de refus. |
| `chain input` | Trafic dont la destination est l’hôte Proxmox lui-même. | Protège SSH, Proxmox et les services système avec `policy drop`. |
| `chain forward` | Trafic qui traverse l’hôte vers un autre réseau. | Contrôle les échanges entre Internet, Tailscale et les bridges LXC. |
| `ct state established,related` | Paquets appartenant à une connexion déjà autorisée. | Laisse passer les réponses sans ouvrir un nouveau flux dans chaque sens. |
| `iifname` / `oifname` | Interfaces d’entrée et de sortie du paquet. | Impose le chemin exact, par exemple `tailscale0` vers `<lxc-bridge>`. |
| `dnat to <proxy-ip>` | Remplace la destination d’un paquet entrant. | Envoie les ports publics `80/443` au seul container Caddy. |
| `masquerade` | Remplace l’adresse source privée par celle de l’hôte. | Permet aux LXC d’accéder à Internet malgré leurs adresses non routables. |

L’ordre est important : le hook `prerouting` applique le DNAT avant la décision de
forwarding, puis `postrouting` applique le masquerade juste avant la sortie. La
politique `drop` reste la valeur par défaut ; chaque ligne `accept` constitue donc
une ouverture volontaire et limitée.

Le trafic Internet ne peut donc pas joindre directement un container métier.

## Activer le firewall

Vérifier la syntaxe avant de charger les règles :

```bash
nft -c -f /etc/nftables.conf
```

Activer nftables au démarrage et immédiatement :

```bash
systemctl enable --now nftables
```

Recharger les règles depuis le fichier :

```bash
systemctl reload nftables
```

Afficher le ruleset réellement actif :

```bash
nft list ruleset
```

::: info Résultat attendu

SSH et Proxmox publics sont fermés, Tailscale reste autorisé, `80/443` sont
redirigés vers Caddy et les containers peuvent sortir vers Internet.

:::
