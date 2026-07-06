import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import ScopeBadge from './components/ScopeBadge.vue'
import ArchitectureDiagram from './components/ArchitectureDiagram.vue'
import IsolatedServiceDiagram from './components/IsolatedServiceDiagram.vue'
import WiredProjectDiagram from './components/WiredProjectDiagram.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('ScopeBadge', ScopeBadge)
    app.component('ArchitectureDiagram', ArchitectureDiagram)
    app.component('IsolatedServiceDiagram', IsolatedServiceDiagram)
    app.component('WiredProjectDiagram', WiredProjectDiagram)
  }
} satisfies Theme
