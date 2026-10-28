# Médico responsável nas entradas do Financeiro

## O que muda para o usuário
- Ao lançar uma **Receita**, aparece o campo opcional "Médico responsável", com os médicos ativos da clínica. Em **Despesa** o campo some (e o valor é limpo).
- Na lista de transações, receitas com médico mostram "· Dr(a). Nome" na linha secundária.
- Cada receita ganha um pequeno botão de editar o médico (trocar ou remover), sem mexer em outros campos.
- Relatórios: o gráfico/tabela de receita por profissional e o filtro por profissional passam a usar o médico do lançamento quando houver; se não houver, continuam usando o médico do agendamento (como hoje). Exportações PDF/Excel herdam isso automaticamente. Nenhuma outra tela muda.
- Permissões continuam iguais: só o admin da clínica vê e edita o Financeiro.

## Mudança no banco (precisa da sua aprovação)
Somente adições, nenhum registro criado, alterado ou apagado:

```sql
ALTER TABLE public.financial_records ADD COLUMN doctor_id uuid NULL;
CREATE INDEX financial_records_doctor_id_idx ON public.financial_records(doctor_id);

-- Validação no servidor: médico precisa ser da mesma clínica e só em receitas
CREATE FUNCTION public.validate_financial_doctor() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.doctor_id IS NULL THEN RETURN NEW; END IF;
  IF NEW.type <> 'receita' THEN
    RAISE EXCEPTION 'Médico responsável só pode ser informado em receitas';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = NEW.doctor_id AND clinic_id = NEW.clinic_id AND role = 'medico'
  ) THEN
    RAISE EXCEPTION 'Médico responsável não pertence a esta clínica';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.validate_financial_doctor() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_validate_financial_doctor
BEFORE INSERT OR UPDATE OF doctor_id, type, clinic_id ON public.financial_records
FOR EACH ROW EXECUTE FUNCTION public.validate_financial_doctor();
```

- Registros antigos ficam com o campo vazio; nada é recalculado.
- As regras de acesso atuais (só admin da própria clínica) não mudam. O identificador do médico segue o mesmo padrão já usado na Agenda (id do usuário).

## Arquivos
- `src/components/NewFinancialRecordDialog.tsx` — select de médicos (só em receita), grava `doctor_id` em todas as parcelas.
- `src/pages/Financeiro.tsx` — nome do médico na linha secundária + diálogo pequeno para editar o médico.
- `src/pages/Relatorios.tsx` — atribuição por profissional prioriza o médico do lançamento.

## Teste
Logado como admin, sem criar registros: abrir o formulário e conferir que o campo aparece só em Receita; verificar lista e Relatórios sem erros. A validação do servidor é conferida por leitura da regra (testar gravação exigiria criar registro).
