import { describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { indexLessonsByDay } from '@/domain/calendar'
import { spDate } from '@/domain/time'
import type { Student } from '@/domain/types'
import { lessonAt, NOW } from '@/test/helpers'
import MonthCalendar from './MonthCalendar.vue'

const studentsById = { maria: { id: 'maria', name: 'Maria Clara', colorKey: 'violet' } as Student }
const lessonsByDay = indexLessonsByDay([lessonAt('a', 'maria', spDate(2026, 11, 22, 9, 0))])
const render = () => renderToString(createSSRApp({ render: () => h(MonthCalendar, { selected: NOW, today: NOW, lessonsByDay, studentsById }) }))

describe('MonthCalendar', () => {
  it('mostra as iniciais no indicador compacto e o nome no rótulo do dia', async () => {
    const html = await render()
    expect(html).toMatch(/class="mark"[^>]*>MC</)
    expect(html).toMatch(/aria-label="[^"]*22 de dezembro, 1 aula: Maria Clara"/)
  })
})
