<script setup lang="ts">
import { type Component } from 'vue'
import BaseCard from '@/components/BaseCard.vue'
import EmptyState from '@/components/EmptyState.vue'

defineProps<{ title: string; intro: string; tone: 'mint' | 'lavender' | 'sky' | 'rose'; icon: Component; emptyTitle: string; emptyText: string; stage: string }>()
</script>

<template>
  <div class="page">
    <header class="head">
      <span class="chip" :class="`chip--${tone}`"><component :is="icon" :size="24" aria-hidden="true" /></span>
      <div><h1>{{ title }}</h1><p class="muted">{{ intro }}</p></div>
    </header>
    <BaseCard>
      <EmptyState :title="emptyTitle" :text="emptyText" />
      <p class="muted small stage">Disponível na {{ stage }}.</p>
    </BaseCard>
    <slot />
  </div>
</template>

<style scoped>
.page { display: grid; gap: var(--space-5); }
.head { display: flex; align-items: center; gap: var(--space-4); }
.chip { flex: none; display: grid; place-items: center; width: 52px; height: 52px; border-radius: var(--radius); color: var(--primary-strong); }
.chip--mint { background: var(--mint); } .chip--lavender { background: var(--lavender); }
.chip--sky { background: var(--sky); } .chip--rose { background: var(--rose); }
.stage { text-align: center; }
</style>
