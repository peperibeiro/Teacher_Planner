// Destino de "Cadastrar link": a edição do aluno, com o foco no campo pedido. Volta ao perfil depois de salvar.
export const linkEditTarget = (studentId: string, campo: 'meet' | 'drive') =>
  ({ name: 'student-edit', params: { id: studentId }, query: { origem: 'perfil', campo } })
