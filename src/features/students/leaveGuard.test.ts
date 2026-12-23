import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString, type SSRContext } from 'vue/server-renderer'
import { useDataStore } from '@/stores/data'
import { NOW } from '@/test/helpers'
import LeaveDialog from './LeaveDialog.vue'
import { createLeaveGuard } from './leaveGuard'
import { useStudentForm } from './useStudentForm'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

type Form = ReturnType<typeof useStudentForm>

/** Abre um formulário (cadastro, ou edição de `id`) com o guard ligado a um router real em memória. */
async function open(id?: string) {
  const data = useDataStore()
  await data.load()
  const form = useStudentForm(id ? data.studentsById[id] : undefined)
  const guard = createLeaveGuard(() => form.isDirty.value)
  const Page = { render: () => null }
  const router = createRouter({ history: createMemoryHistory(), routes: ['/form', '/alunos', '/tarefas'].map((path) => ({ path, component: Page })) })
  await router.push('/form')
  router.beforeEach(() => guard.confirmLeave())
  return { data, form, guard, router, path: () => router.currentRoute.value.path }
}
const settle = () => new Promise((r) => setTimeout(r, 0))

/** Preenche um cadastro válido, sem horários. */
const fill = ({ form }: Form) => Object.assign(form, { name: 'Carla Dias', level: 'Beginner', colorKey: 'violet', price: '100' })

describe('sem alterações', () => {
  it.each([['cadastro', undefined], ['edição preenchida', 'maria'], ['edição de pausado', 'rafael']])('%s: sai direto', async (_, id) => {
    const { form, guard, router, path } = await open(id)
    expect(form.isDirty.value).toBe(false)
    await router.push('/alunos')
    expect(guard.open.value).toBe(false)
    expect(path()).toBe('/alunos')
  })

  it('abrir a prévia não conta como alteração', async () => {
    const { form } = await open('maria')
    form.preview()
    expect(form.isDirty.value).toBe(false)
  })
})

describe('o que conta como alteração', () => {
  it.each([
    ['name', 'Ana'], ['level', 'B1'], ['age', '9'], ['objective', 'Viagem'], ['notes', 'obs'], ['colorKey', 'olive'], ['price', '90'],
    ['meetUrl', 'x'], ['driveUrl', 'x'], ['absencePolicy', 'charge'], ['startDate', '2027-01-01'], ['endDate', '2027-02-01'],
  ] as const)('campo %s, no cadastro e na edição; voltar ao valor anterior desfaz', async (field, value) => {
    for (const id of [undefined, 'maria']) {
      const { form } = await open(id)
      const before = form.form[field]
      Object.assign(form.form, { [field]: value })
      expect(form.isDirty.value).toBe(true)
      Object.assign(form.form, { [field]: before })
      expect(form.isDirty.value).toBe(false)
    }
  })

  it('adicionar, editar e remover horários', async () => {
    const { form } = await open('maria')
    form.addSlot()
    expect(form.isDirty.value).toBe(true)
    form.removeSlot(2)
    expect(form.isDirty.value).toBe(false)
    form.form.slots[0]!.durationMinutes = 90
    expect(form.isDirty.value).toBe(true)
    form.form.slots[0]!.durationMinutes = 60
    form.removeSlot(0)
    expect(form.isDirty.value).toBe(true)
  })

  it('remover e recriar o mesmo horário não é alteração, mesmo em outra ordem', async () => {
    const { form } = await open('maria')
    const first = { ...form.form.slots[0]! }
    form.removeSlot(0)
    form.addSlot()
    Object.assign(form.form.slots[1]!, first)
    expect(form.isDirty.value).toBe(false)
  })

  it('a data da mudança só conta enquanto tem efeito', async () => {
    const { form } = await open('maria')
    form.form.slots[0]!.startTime = '11:00'
    Object.assign(form.form, { applyMode: 'from_date', applyDate: '2027-01-11' })
    expect(form.isDirty.value).toBe(true)
    form.form.slots[0]!.startTime = '09:00' // o controle some da tela
    expect(form.isDirty.value).toBe(false)
  })
})

describe('com alterações', () => {
  it('pede confirmação; continuar editando preserva tudo', async () => {
    const { form, guard, router, path } = await open()
    fill(form)
    form.addSlot()
    const typed = structuredClone({ ...form.form, slots: form.form.slots.map((s) => ({ ...s })) })

    const navigation = router.push('/alunos')
    await settle()
    expect(guard.open.value).toBe(true)
    expect(path()).toBe('/form')

    guard.keepEditing()
    await navigation
    expect(guard.open.value).toBe(false)
    expect(path()).toBe('/form')
    expect(form.form).toEqual(typed)
  })

  it('descartar segue para o destino sem gravar nada', async () => {
    const { data, form, guard, router, path } = await open('maria')
    const [students, lessons] = [data.students, data.lessons]
    form.form.name = 'Outro nome'
    form.removeSlot(0)

    const navigation = router.push('/alunos')
    await settle()
    guard.discard()
    await navigation

    expect(path()).toBe('/alunos')
    expect(data.students).toBe(students)
    expect(data.lessons).toBe(lessons)
    expect(useStudentForm(data.studentsById.maria).form.name).toBe('Maria Clara')
  })

  it('uma segunda navegação não abre outra confirmação: a resposta vale para o último destino', async () => {
    const { form, guard, router, path } = await open()
    fill(form)
    const first = router.push('/alunos')
    await settle()
    const second = router.push('/tarefas')
    await settle()
    expect(guard.open.value).toBe(true)
    guard.discard()
    await Promise.all([first, second])
    expect(guard.open.value).toBe(false)
    expect(path()).toBe('/tarefas')
  })

  it('atualizar ou fechar a página pede o aviso nativo só quando há o que perder', async () => {
    const { form, guard } = await open()
    const event = () => ({ preventDefault: vi.fn(), returnValue: undefined }) as unknown as BeforeUnloadEvent
    const clean = event()
    guard.beforeUnload(clean)
    expect(clean.preventDefault).not.toHaveBeenCalled()
    fill(form)
    const dirty = event()
    guard.beforeUnload(dirty)
    expect(dirty.preventDefault).toHaveBeenCalledOnce()
    expect(dirty.returnValue).toBe('')
  })
})

describe('salvamento', () => {
  it.each([['cadastro', undefined], ['edição', 'maria']])('%s salvo: sai sem aviso', async (_, id) => {
    const { form, guard, router, path } = await open(id)
    if (id) form.form.name = 'Maria C.'
    else fill(form)
    form.preview()
    expect(form.save()).not.toBeNull()
    expect(form.isDirty.value).toBe(false)
    await router.push('/alunos')
    expect(guard.open.value).toBe(false)
    expect(path()).toBe('/alunos')
  })

  it('que falha mantém os dados e a proteção', async () => {
    const { data, form } = await open()
    const other = useStudentForm()
    for (const f of [form, other]) {
      fill(f)
      f.addSlot()
      Object.assign(f.form.slots[0]!, { weekday: 1, startTime: '14:00', durationMinutes: 30 })
      f.preview()
    }
    other.save()
    const lessons = data.lessons

    expect(form.save()).toBeNull() // o horário foi ocupado depois da prévia

    expect(data.lessons).toBe(lessons)
    expect(form.form).toMatchObject({ name: 'Carla Dias', price: '100', slots: [{ startTime: '14:00' }] })
    expect(form.isDirty.value).toBe(true)
  })
})

describe('LeaveDialog', () => {
  async function render(isOpen: boolean) {
    const context: SSRContext = {}
    await renderToString(createSSRApp({ render: () => h(LeaveDialog, { open: isOpen }) }), context)
    return context.teleports?.body ?? ''
  }

  it('aberto, é um diálogo modal com as duas ações identificadas', async () => {
    const html = await render(true)
    for (const text of ['role="dialog"', 'aria-modal="true"', 'aria-label="Descartar alterações?"', 'Continuar editando', 'Descartar alterações']) expect(html).toContain(text)
  })

  it('fechado, não renderiza nada', async () => expect(await render(false)).not.toContain('Continuar editando'))
})
