<script setup lang="ts">
// Resumo dos minutos de uma reposição; os números vêm sempre de `makeupCoverage`.
import { durationLabel } from '@/domain/price'

const props = defineProps<{ total: number; duration: number; origins: number; own?: number; complement: number; covered: number; excess: number }>()
const minutes = (value: number) => (value ? durationLabel(value) : '0 min')
</script>

<template>
  <dl class="tabular">
    <div><dt>Aulas originais</dt><dd>{{ minutes(props.total) }}</dd></div>
    <div><dt>Reposição</dt><dd>{{ props.duration ? minutes(props.duration) : 'escolha a duração' }}</dd></div>
    <div><dt>Coberto pelas aulas originais</dt><dd>{{ minutes(props.origins) }}</dd></div>
    <div v-if="props.own"><dt>Coberto pela cobrança da reposição</dt><dd>{{ minutes(props.own) }}</dd></div>
    <div><dt>Coberto por complementos</dt><dd>{{ minutes(props.complement) }}</dd></div>
    <div><dt>Total coberto</dt><dd>{{ minutes(props.covered) }}</dd></div>
    <div><dt>Excedente</dt><dd>{{ minutes(props.excess) }}</dd></div>
  </dl>
</template>

<style scoped>
dl { display: grid; gap: var(--space-1); margin: 0; }
div { display: flex; justify-content: space-between; gap: var(--space-3); }
dd { margin: 0; font-weight: 600; text-align: right; }
</style>
