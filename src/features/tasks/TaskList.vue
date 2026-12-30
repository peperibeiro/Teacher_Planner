<script setup lang="ts">
import type { Student, Task } from '@/domain/types'
import TaskItem from './TaskItem.vue'

defineProps<{ tasks: Task[]; studentsById: Record<string, Student>; now: Date }>()
defineEmits<{ open: [id: string]; complete: [id: string] }>()
</script>

<template>
  <ul class="list">
    <TaskItem v-for="t in tasks" :key="t.id" :task="t" :student="t.studentId ? studentsById[t.studentId] : undefined" :now="now" @open="$emit('open', $event)" @complete="$emit('complete', $event)" />
  </ul>
</template>

<style scoped>
.list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-2); }
</style>
