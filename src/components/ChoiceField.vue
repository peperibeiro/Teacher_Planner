<script setup lang="ts">
// Escolha única em pílulas (radios nativos: teclado e leitor de tela funcionam sem código extra).
import { useId } from 'vue'
import FieldError from './FieldError.vue'

defineProps<{ label: string; options: readonly { value: string; label: string }[]; error?: string }>()
const model = defineModel<string>({ default: '' })
const id = useId()
</script>

<template>
  <fieldset :aria-invalid="error ? 'true' : undefined" :aria-describedby="error ? `${id}-e` : undefined">
    <legend>{{ label }}</legend>
    <div class="options">
      <label v-for="o in options" :key="o.value">
        <input v-model="model" class="sr-only" type="radio" :name="id" :value="o.value" />
        <span>{{ o.label }}</span>
      </label>
    </div>
    <FieldError v-if="error" :id="`${id}-e`" :text="error" />
  </fieldset>
</template>

<style scoped>
fieldset { display: grid; gap: var(--space-1); min-width: 0; margin: 0; padding: 0; border: 0; }
legend { padding: 0; margin-bottom: var(--space-1); font-weight: 600; font-size: 14px; }
.options { display: flex; flex-wrap: wrap; gap: var(--space-2); }
label { display: flex; flex: 1; cursor: pointer; }
span {
  display: grid; place-items: center; flex: 1; min-height: 44px; padding: 0 var(--space-3); border: 1px solid var(--field-border);
  border-radius: 999px; background: var(--surface); font-size: 14px;
}
input:checked + span { background: var(--primary); border-color: var(--primary); color: var(--on-primary); font-weight: 600; }
input:focus-visible + span { box-shadow: var(--focus); }
</style>
