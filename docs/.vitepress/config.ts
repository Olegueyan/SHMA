import { defineConfig } from 'vitepress'

const sidebar = [
  {
    text: 'Socle',
    items: [
      { text: 'Introduction et architecture', link: '/introduction' },
      { text: 'Préparer Debian 13', link: '/prepare-debian' },
      { text: 'Installer Proxmox VE', link: '/install-proxmox' }
    ]
  },
  {
    text: 'Accès & Réseau',
    items: [
      { text: 'Accès privé et SSH', link: '/private-access-ssh' },
      { text: 'Firewall, routage et DNAT', link: '/firewall-routing-dnat' },
      { text: 'Reverse proxy Caddy', link: '/caddy-reverse-proxy' }
    ]
  },
  {
    text: 'Services',
    items: [
      { text: 'Services LXC', link: '/lxc-services' },
      { text: 'Réseaux de projets', link: '/project-networks' }
    ]
  },
  {
    text: 'Exploitation',
    items: [{ text: 'Sauvegarde et restauration', link: '/backup-restore' }]
  },
  {
    text: 'Dépannage',
    items: [
      { text: 'Démarrer le diagnostic', link: '/troubleshooting/' },
      {
        text: 'Services Proxmox',
        collapsed: false,
        items: [
          { text: 'pve-cluster ne démarre pas', link: '/troubleshooting/pve-cluster' },
          { text: 'pveproxy installé mais ne démarre pas', link: '/troubleshooting/pveproxy' }
        ]
      },
      {
        text: 'Réseau des LXC',
        collapsed: false,
        items: [
          { text: 'Un LXC n’accède pas à Internet', link: '/troubleshooting/lxc-internet' }
        ]
      },
      {
        text: 'Exposition et accès',
        collapsed: false,
        items: [
          { text: 'Caddy ne reçoit pas le trafic', link: '/troubleshooting/caddy-traffic' },
          { text: 'Route Tailscale inaccessible', link: '/troubleshooting/tailscale-route' }
        ]
      }
    ]
  }
]

export default defineConfig({
  lang: 'fr-FR',
  title: 'SHMA',
  titleTemplate: ':title · SHMA',
  description:
    'Construire une architecture auto-hébergée, modulaire et sécurisée avec Debian 13, Proxmox VE, LXC, Caddy et Tailscale.',
  base: '/SHMA/',
  cleanUrls: true,
  lastUpdated: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/SHMA/img/favicon.svg' }],
    ['meta', { name: 'theme-color', content: '#ff6a00' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:locale', content: 'fr_FR' }],
    ['meta', { property: 'og:site_name', content: 'SHMA' }],
    [
      'meta',
      {
        property: 'og:image',
        content: 'https://olegueyan.github.io/SHMA/img/shma-social-card.svg'
      }
    ]
  ],
  markdown: {
    container: {
      infoLabel: 'Information',
      tipLabel: 'Conseil',
      warningLabel: 'Attention',
      dangerLabel: 'Alerte',
      detailsLabel: 'Détails'
    },
    config(md) {
      const renderFence = md.renderer.rules.fence
      if (!renderFence) return

      md.renderer.rules.fence = (tokens, index, options, env, self) => {
        const filePath = tokens[index].info.match(/\[(\/[^\]]+)\]/)?.[1]
        const rendered = renderFence(tokens, index, options, env, self)
        if (!filePath) return rendered

        return rendered
          .replace('<div class="language-', '<div class="has-code-title language-')
          .replace(
            '><button title=',
            `><div class="code-title">${md.utils.escapeHtml(filePath)}</div><button title=`
          )
      }
    }
  },
  themeConfig: {
    logo: {
      light: '/img/logo.svg',
      dark: '/img/logo-dark.svg',
      alt: 'Logo SHMA'
    },
    siteTitle: 'SHMA',
    nav: [
      { text: 'Guide', link: '/introduction', activeMatch: '^/(?!troubleshooting)' },
      { text: 'Dépannage', link: '/troubleshooting/', activeMatch: '^/troubleshooting' }
    ],
    sidebar,
    outline: {
      level: [2, 3],
      label: 'Sur cette page'
    },
    search: {
      provider: 'local',
      options: {
        translations: {
          button: {
            buttonText: 'Rechercher',
            buttonAriaLabel: 'Rechercher dans la documentation'
          },
          modal: {
            noResultsText: 'Aucun résultat trouvé',
            resetButtonTitle: 'Réinitialiser la recherche',
            footer: {
              selectText: 'sélectionner',
              navigateText: 'naviguer',
              closeText: 'fermer'
            }
          }
        }
      }
    },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/Olegueyan/SHMA' }
    ],
    editLink: {
      pattern: 'https://github.com/Olegueyan/SHMA/edit/main/docs/:path',
      text: 'Modifier cette page sur GitHub'
    },
    lastUpdated: {
      text: 'Dernière mise à jour',
      formatOptions: {
        dateStyle: 'medium',
        timeStyle: 'short'
      }
    },
    docFooter: {
      prev: 'Page précédente',
      next: 'Page suivante'
    },
    darkModeSwitchLabel: 'Apparence',
    sidebarMenuLabel: 'Menu',
    returnToTopLabel: 'Retour en haut',
    externalLinkIcon: true,
    footer: {
      message: 'Self-Hosted Modular Architecture',
      copyright: 'Documentation SHMA · Licence MIT'
    }
  }
})
