<script setup lang="ts">
import { computed } from 'vue'
import { initials } from '@/utils/format'

const props = defineProps<{ name: string; strong?: string; soft?: string }>()
const text = computed(() => initials(props.name))
</script>

<template>
  <span class="avatar" :style="{ background: soft ?? 'var(--mint)', boxShadow: `inset 0 0 0 2px ${strong ?? 'var(--green-accent)'}` }" role="img" :aria-label="name">
    {{ text }}
  </span>
</template>

<style scoped>
.avatar {
  flex: none; display: inline-grid; place-items: center; width: 40px; height: 40px;
  border-radius: 50%; font-size: 14px; font-weight: 700; color: var(--text);
}
</style>
