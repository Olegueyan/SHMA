<template>
  <figure class="shma-diagram" aria-labelledby="wired-diagram-title">
    <figcaption id="wired-diagram-title" class="visually-hidden">
      Projet câblé réunissant un front, un back et une base de données sur le même réseau privé.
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
            <span>routes publiques choisies</span>
          </div>
          <div class="diagram-node diagram-node--accent">
            <strong>Caddy</strong>
            <span>Front ou API</span>
          </div>
        </div>

        <div class="diagram-path">
          <div class="diagram-node diagram-node--private">
            <strong>Edge privé</strong>
            <span>Tailscale</span>
          </div>
          <div class="diagram-route diagram-route--private">
            <b aria-hidden="true">↓</b>
            <span>entrées privées</span>
          </div>
          <div class="diagram-node diagram-node--private">
            <strong>Entrées privées</strong>
            <span>Dashboard · SSH · administration</span>
          </div>
        </div>
      </div>

      <section class="diagram-lane" aria-label="Réseau câblé projet B">
        <header>
          <strong>Réseau câblé projet B</strong>
          <span>vmbr20 / 10.10.20.0/24</span>
        </header>
        <div class="diagram-lane-body">
          <div class="diagram-service-grid">
            <div class="diagram-node diagram-node--accent">
              <strong>front</strong>
              <span>10.10.20.10</span>
            </div>
            <div class="diagram-node diagram-node--accent">
              <strong>back</strong>
              <span>10.10.20.11</span>
            </div>
            <div class="diagram-node diagram-node--accent">
              <strong>db</strong>
              <span>10.10.20.12</span>
            </div>
          </div>
          <p class="diagram-internal-route">voies internes autorisées : front → back → db</p>
        </div>
      </section>
    </div>
  </figure>
</template>
