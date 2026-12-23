<script setup lang="ts">
// Confirmação de descarte. Fechar, Esc ou clicar fora equivalem a continuar editando.
import BaseButton from '@/components/BaseButton.vue'
import BaseDrawer from '@/components/BaseDrawer.vue'

defineProps<{ open: boolean }>()
defineEmits<{ keep: []; discard: [] }>()
</script>

<template>
  <BaseDrawer :open="open" title="Descartar alterações?" @close="$emit('keep')">
    <p>As informações preenchidas ainda não foram salvas. Se sair agora, elas serão perdidas.</p>
    <div class="actions">
      <BaseButton @click="$emit('keep')">Continuar editando</BaseButton>
      <BaseButton variant="secondary" @click="$emit('discard')">Descartar alterações</BaseButton>
    </div>
  </BaseDrawer>
</template>

<style scoped>
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-5); }
</style>
