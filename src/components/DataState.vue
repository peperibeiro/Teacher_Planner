<script setup lang="ts">
import BaseButton from './BaseButton.vue'
import ErrorState from './ErrorState.vue'
import LoadingState from './LoadingState.vue'

defineProps<{ status: 'idle' | 'loading' | 'ready' | 'error'; error?: string | null }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <LoadingState v-if="status === 'idle' || status === 'loading'" :lines="4" />
  <ErrorState v-else-if="status === 'error'" :text="error ?? undefined">
    <BaseButton variant="secondary" @click="$emit('retry')">Tentar novamente</BaseButton>
  </ErrorState>
  <slot v-else />
</template>
