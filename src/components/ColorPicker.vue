<script setup lang="ts">
import { Check } from '@lucide/vue'
import { computed, useId } from 'vue'
import { colorOf } from '@/services/demoService'
import FieldError from './FieldError.vue'

const props = defineProps<{
  colors: readonly { key: string; label: string }[]
  label?: string; hint?: string; error?: string
  /** Cor -> nomes dos outros alunos que já a usam (ver `colorUsage`). Só avisa; não impede a escolha. */
  usedBy?: Record<string, string[]>
}>()
// Radios nativos: Tab entra no grupo e as setas trocam a opção. A região role=status fica sempre no DOM
// para o leitor de tela anunciar o aviso quando ele surge.
const model = defineModel<string>({ default: '' })
const id = useId()

const options = computed(() => props.colors.map((c) => ({ ...c, ...colorOf(c.key), users: props.usedBy?.[c.key] ?? [] })))
const warning = computed(() => {
  const selected = options.value.find((o) => o.key === model.value)
  if (!selected || selected.users.length === 0) return ''
  return `A cor ${selected.label} já é usada por ${selected.users.join(', ')}. Você ainda pode escolhê-la.`
})
const describedBy = computed(() => [props.hint && `${id}-h`, props.error && `${id}-e`].filter(Boolean).join(' ') || undefined)
</script>

<template>
  <fieldset
    class="picker" role="radiogroup" :aria-labelledby="`${id}-l`"
    :aria-invalid="error ? 'true' : undefined" :aria-describedby="describedBy">
    <legend :id="`${id}-l`">{{ label ?? 'Cor de identificação' }}</legend>
    <div class="options">
      <label v-for="o in options" :key="o.key" class="option">
        <input v-model="model" class="sr-only" type="radio" :name="id" :value="o.key" />
        <span class="body">
          <span class="swatch" :style="{ background: o.soft, borderColor: o.strong }" aria-hidden="true">
            <Check v-if="model === o.key" :size="16" />
          </span>
          <span class="text">
            <span>{{ o.label }}</span>
            <span v-if="o.users.length > 0" class="muted used">Em uso<span class="sr-only"> por {{ o.users.join(', ') }}</span></span>
          </span>
        </span>
      </label>
    </div>
    <p v-if="hint" :id="`${id}-h`" class="muted small">{{ hint }}</p>
    <p class="warning small" role="status">{{ warning }}</p>
    <FieldError v-if="error" :id="`${id}-e`" :text="error" />
  </fieldset>
</template>

<style scoped>
.picker { display: grid; gap: var(--space-2); min-width: 0; margin: 0; padding: 0; border: 0; }
legend { padding: 0; margin-bottom: var(--space-1); font-weight: 600; font-size: 14px; }
.options { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: var(--space-2); }
.option { position: relative; display: flex; cursor: pointer; }
.body {
  flex: 1; display: flex; align-items: center; gap: var(--space-2); min-height: 52px; padding: var(--space-2);
  background: var(--surface); border: 1px solid var(--field-border); border-radius: var(--radius-sm);
}
input:checked + .body { background: var(--lavender); border-color: var(--primary); box-shadow: inset 0 0 0 1px var(--primary); }
input:focus-visible + .body { box-shadow: var(--focus); }
.swatch { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border: 3px solid; border-radius: 50%; color: var(--text); }
.text { display: grid; min-width: 0; font-size: 14px; font-weight: 600; line-height: 1.3; }
.used { font-size: 12px; font-weight: 500; }
.warning:empty { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.warning:not(:empty) { padding: var(--space-2) var(--space-3); background: var(--sky); border-radius: var(--radius-sm); }
</style>
