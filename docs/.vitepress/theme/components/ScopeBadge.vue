<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  variant: 'public' | 'private' | 'optional'
}>()

const label = computed(
  () =>
    ({
      public: 'Public',
      private: 'Privé',
      optional: 'Optionnel'
    })[props.variant]
)
</script>

<template>
  <span class="scope-badge" :class="`scope-badge--${variant}`">{{ label }}</span>
</template>
