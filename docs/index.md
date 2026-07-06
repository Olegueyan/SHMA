---
layout: home
title: Self-Hosted Modular Architecture
titleTemplate: false

hero:
  name: Self-Hosted
  text: Modular Architecture
  tagline: Socle auto-hébergé, modulaire, sécurisé et reproductible.
  image:
    light: /img/logo.svg
    dark: /img/logo-dark.svg
    alt: Logo de la documentation SHMA
  actions:
    - theme: brand
      text: Commencer le guide
      link: /introduction
    - theme: alt
      text: Voir l’architecture
      link: /introduction#schema-global

features:
  - icon: 🧱
    title: Hôte minimal
    details: Debian 13, Proxmox VE, nftables et Tailscale forment un socle maîtrisé. Les services restent dans leurs containers.
  - icon: 🔒
    title: Administration privée
    details: SSH, Proxmox et les dashboards internes restent accessibles par Tailscale, hors de l’Internet public.
  - icon: ↗
    title: Exposition contrôlée
    details: Caddy centralise TLS et ne publie que les routes explicitement autorisées vers les services LXC.
---

<div class="home-stack" aria-label="Technologies utilisées">
  <span>Debian 13</span>
  <span>Proxmox VE</span>
  <span>LXC</span>
  <span>Caddy</span>
  <span>Tailscale</span>
  <span>nftables</span>
</div>
