<template>
  <figure class="shma-diagram" aria-labelledby="architecture-diagram-title">
    <figcaption id="architecture-diagram-title" class="visually-hidden">
      Architecture globale SHMA, des accès Internet et Tailscale jusqu’aux services LXC.
    </figcaption>

    <div class="diagram-surface architecture-flow">
      <div class="diagram-node diagram-node--accent">
        <strong>Internet</strong>
        <span>Flux publics autorisés : 80 / 443</span>
      </div>
      <div class="diagram-arrow" aria-hidden="true">↓</div>
      <div class="diagram-node diagram-node--accent">
        <strong>Hôte Debian 13 / Proxmox VE</strong>
        <span>nftables · routage · DNAT vers le proxy</span>
      </div>
      <div class="diagram-arrow" aria-hidden="true">↓</div>
      <div class="diagram-node diagram-node--accent">
        <strong>LXC Caddy</strong>
        <span>TLS · reverse proxy · publication des routes</span>
      </div>
      <div class="diagram-arrow" aria-hidden="true">↓</div>

      <div class="diagram-service-grid">
        <div class="diagram-node diagram-node--accent">
          <strong>Service LXC</strong>
          <span>API ou application</span>
        </div>
        <div class="diagram-node diagram-node--accent">
          <strong>Service LXC</strong>
          <span>Dashboard privé</span>
        </div>
        <div class="diagram-node diagram-node--accent">
          <strong>Service LXC</strong>
          <span>Backend interne</span>
        </div>
      </div>

      <div class="diagram-arrow diagram-arrow--private" aria-hidden="true">↑</div>
      <div class="diagram-node diagram-node--private">
        <strong>Tailscale Admin</strong>
        <span>SSH hôte · Proxmox 8006 · maintenance privée</span>
      </div>
    </div>
  </figure>
</template>
