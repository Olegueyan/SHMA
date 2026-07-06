<template>
  <figure class="shma-diagram" aria-labelledby="isolated-diagram-title">
    <figcaption id="isolated-diagram-title" class="visually-hidden">
      Container autonome sur un réseau isolé, accessible facultativement par Caddy ou Tailscale.
    </figcaption>

    <div class="diagram-surface pattern-flow">
      <div class="diagram-entry-grid">
        <div class="diagram-path">
          <div class="diagram-node diagram-node--accent">
            <strong>Edge public</strong>
            <span>Internet 80 / 443</span>
          </div>
          <div class="diagram-route">
            <b aria-hidden="true">↓</b>
            <span>route publique optionnelle</span>
          </div>
          <div class="diagram-node diagram-node--accent">
            <strong>Caddy</strong>
            <span>Reverse proxy</span>
          </div>
        </div>

        <div class="diagram-path">
          <div class="diagram-node diagram-node--private">
            <strong>Edge privé</strong>
            <span>Tailscale</span>
          </div>
          <div class="diagram-route diagram-route--private">
            <b aria-hidden="true">↓</b>
            <span>accès privé optionnel</span>
          </div>
          <div class="diagram-node diagram-node--private">
            <strong>Accès admin</strong>
            <span>SSH ou dashboard privé</span>
          </div>
        </div>
      </div>

      <section class="diagram-lane" aria-label="Réseau isolé projet A">
        <header>
          <strong>Réseau isolé projet A</strong>
          <span>vmbr10 / 10.10.10.0/24</span>
        </header>
        <div class="diagram-lane-body">
          <div class="diagram-node diagram-node--accent">
            <strong>Container service-a</strong>
            <span>10.10.10.10 · aucune dépendance directe</span>
          </div>
        </div>
      </section>
    </div>
  </figure>
</template>
