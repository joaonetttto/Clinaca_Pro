
# Auditoria Técnica ClinicPro — Relatório Completo

Análise cobrindo 21 arquivos de frontend, 4 edge functions, 15 tabelas com suas RLS/grants, linter do Supabase e scanner de segurança. Nenhum código foi alterado.

---

## 1. O que está implementado e funcionando bem

**Arquitetura & Auth**
- Multi-tenant por `clinic_id` com RLS habilitada em **todas as 15 tabelas**.
- `AuthContext` com `onAuthStateChange` + fetch de role/clinic via RPC `get_user_role` e `profiles`.
- RBAC de rotas via `ProtectedRoute` + `routePermissions` centralizado em `src/lib/permissions.ts`.
- Redirecionamento correto de `super_admin` para `/admin-saas`.

**Módulos maduros**
- **Pacientes:** listagem, busca por nome/CPF, chips visuais, empty states, máscaras centralizadas em `lib/masks.ts`.
- **Agenda:** detecção de conflitos em tempo real no front, troca rápida de status, integração automática com financeiro ao concluir.
- **Prontuário:** timeline cronológica, resumo por paciente, edição inline, busca via Combobox.
- **Serviços:** máscara BRL, presets de duração, integração com agenda propagando valor e duração.
- **Financeiro:** parcelamento com split automático, filtros combinados (status/período/tipo), integração via agenda.
- **Relatórios:** filtros por mês/ano ou período customizado + profissional, KPIs, exportação PDF/XLSX.
- **Assinaturas (SaaS):** trial de 7 dias automático, `SubscriptionContext` global, banner de bloqueio, histórico de pagamentos, hook `useSubscriptionGuard` bloqueando criação quando vencido.
- **Admin SaaS:** dashboard MRR/status, bloqueio de clínicas, prorrogação manual.
- **Notificações:** Realtime via Supabase Channels, preferências por canal, log de lembretes de pacientes.
- **UX:** `EmptyState` reutilizável, empty states contextuais, feedback visual de busca.

---

## 2. Implementado mas incompleto ou com problemas

| Módulo | Problema |
|---|---|
| **Pacientes** | Sem log de alterações; cálculo de idade impreciso (`/365.25` em `PacienteDetalhes:128`); busca por CPF sensível a máscara |
| **Agenda** | Views "Semana" e "Mês" não mudam a lista; sem grade visual (calendar view); permite agendamento retroativo; conflito detectado só no front — sem constraint no banco |
| **Prontuário** | Filtro do `Command` no diálogo de novo registro tem `return 1` — **busca de paciente quebrada**; sem anexos (PDF/imagens); textareas pequenas |
| **Serviços** | `splitDuration` pode quebrar com valor nulo |
| **Financeiro** | Permite salvar valor zero; arredondamento de parcelas pode gerar sobra de centavos |
| **Relatórios** | Lucro estimado ignora impostos/taxas; eixo X dos gráficos ilegível em períodos longos |
| **Configurações** | "Identidade Visual" e "Permissões" só informativas; CNPJ sem validação de dígito verificador |
| **Assinatura** | Pagamento 100% mockado; expiração é marcada no client — se ninguém logar, status "ativa" permanece indefinidamente no banco |
| **Usuários** | Modal "trocar senha obrigatória" bloqueia UI, mas usuário pode chamar API direto e ignorar |
| **Login** | E-mail case-sensitivity depende só do front |

---

## 3. Módulos essenciais faltando completamente

Todos os módulos essenciais estão presentes (pacientes, agenda, prontuário, serviços, financeiro, relatórios). **Nenhum core module está faltando.** O que está ausente são funcionalidades complementares comuns:
- Anexos em prontuário (documentos, exames, imagens)
- Documentos PDF timbrados (receita, atestado, declaração)
- Portal do paciente (autoatendimento)
- Envio real de lembretes por WhatsApp/SMS/e-mail (hoje é apenas log interno)
- Grade visual da agenda (calendar view semanal/mensal)
- Prescrição eletrônica assinada digitalmente

---

## 4. Riscos de segurança e bugs identificados

### 🔴 CRÍTICOS

**S1. IDOR em Pacientes** — `PacienteDetalhes.tsx:48` busca por `id` apenas. Um usuário logado pode ver dados de qualquer paciente do sistema se descobrir o UUID. *(A RLS deveria bloquear, mas o front não filtra explicitamente — depende inteiramente da política estar correta em produção.)*

**S2. Cross-Tenant Update em Agenda** — `AppointmentDetailsDialog:181` e `:205` fazem `.update()` apenas por `id`, sem `.eq("clinic_id", clinicId)`. Mesma classe de IDOR em Financeiro (`Financeiro.tsx:66`, `togglePaymentStatus`) e Serviços (`Servicos.tsx:163`, `toggleActive`).

**S3. Enumeração de usuários (verify-clinic)** — `supabase/functions/verify-clinic/index.ts:67-74` lista **todos** os usuários do sistema (`listUsers({perPage:1000})`) via endpoint público sem auth. Vaza PII em massa e permite descobrir se um e-mail está cadastrado. **Além disso**, essa edge function parece legada da versão antiga de login multi-step; a memória diz que o login atual é single-step direto no Supabase Auth — provavelmente **é código morto que deve ser removido**.

**S4. Missing WITH CHECK em UPDATE policies** — Políticas em `appointments`, `medical_records`, `patients`, `financial_records`, `services`, `notifications` usam `USING` mas **não** `WITH CHECK`. Um usuário legítimo pode alterar o `clinic_id` de um registro seu e "migrar" dados para outra clínica.

**S5. Faturamento duplicado** — `AppointmentDetailsDialog.handleQuickStatus` insere registro financeiro sempre que o status vira "concluído", sem checar se já existe. Alternar concluído→cancelado→concluído gera receita duplicada.

### 🟠 ALTOS

**S6. GRANTs excessivos ao `anon`** — role `anon` tem `arwdDxt` em `medical_records`, `financial_records`, `clinics`. Está bloqueado por RLS, mas viola princípio de menor privilégio: uma política mal escrita expõe tudo. Corretamente deveria ser `TO authenticated`.

**S7. `password_hash` da clínica exposta via SELECT** — coluna ainda existe em `clinics` e é retornada pela política "Users can view own clinic". Correção anterior revogou GRANT da coluna mas política SELECT continua devolvendo. Além disso, hash é **SHA-256 com salt simples** (`register-clinic:18-26`) — vulnerável a GPU brute-force. Recomendado Argon2id/bcrypt (mas Web Crypto API é a única lib permitida por memória do projeto — **conflito de constraint que precisa ser discutido**).

**S8. Registro público sem rate limit / CAPTCHA** — `register-clinic` cria clínica + trial + usuário auth em endpoint público. Vulnerável a mass-signup e exaustão do plano.

**S9. Perfil órfão** — 1 registro em `profiles` com `clinic_id` NULL.

### 🟡 MÉDIOS

**S10. Expiração de assinatura no client** — `SubscriptionContext:69-70` marca `vencida` no client. Sem cron/edge function, clínicas que não logam permanecem "ativa" no banco → dashboards SaaS incorretos e cobrança perdida.

**S11. Detecção de conflito de agenda só no front** — dois recepcionistas simultâneos podem inserir agendamentos concorrentes. Sem constraint EXCLUDE no Postgres.

**S12. Validação de documentos superficial** — CPF/CNPJ validam só tamanho, não dígito verificador.

**S13. Recepcionista pode ver prontuário via URL direta?** — `Prontuario.tsx` está sob `ProtectedRoute allowedRoles=["admin","medico"]`, mas o próprio componente não checa role internamente. OK enquanto rota estiver protegida.

**S14. Trocar senha obrigatória contornável** — modal em `AppLayout` é apenas UI; API não bloqueia. Usuário técnico consegue ignorar.

**S15. CORS `*`** em todas as edge functions.

### 🟢 BAIXOS

- Warnings do linter: 3 `SECURITY DEFINER` funções executáveis por signed-in users (aceitável — são as helpers `has_role`, `get_user_role`, `get_user_clinic_id` necessárias para RLS).
- Políticas em `profiles` e `user_roles` aplicadas ao role `{public}` em vez de `{authenticated}` — funcional, mas frágil.
- Sem policy DELETE em `notifications` e `medical_records` — fail-closed intencional (OK).

---

## 5. Sugestões de melhorias / funcionalidades extras

**Curto prazo (alto valor, baixo esforço)**
- Grade visual da agenda (dia/semana/mês com FullCalendar ou similar)
- Anexos em prontuário (Supabase Storage + bucket privado por clínica)
- Geração de PDF timbrado (receita, atestado, declaração de comparecimento)
- Validação real de CPF/CNPJ (dígito verificador)
- Cron/edge function para atualizar `subscriptions.status='vencida'` server-side

**Médio prazo**
- Envio real de lembretes: integração WhatsApp Business API, Twilio SMS, e-mail transacional (Resend)
- Portal do paciente (visualizar próximas consultas, histórico, baixar receitas)
- Prescrição eletrônica com QR code
- Auditoria (`audit_log`) para todas as alterações em pacientes/prontuários/financeiro
- Integração de pagamento real (Stripe/Asaas/Pagar.me) para assinaturas

**Longo prazo**
- TISS/TUSS para convênios
- Telemedicina (videochamada integrada)
- App mobile (React Native)
- BI / analytics avançado por especialidade

---

## 6. Backlog priorizado (severidade × esforço)

Legenda de esforço: **P**=Pequeno (< 2h) · **M**=Médio (meio dia) · **G**=Grande (1-2 dias)

### 🔴 Sprint 1 — Segurança crítica (fazer primeiro)

| # | Item | Severidade | Esforço |
|---|---|---|---|
| 1 | Adicionar `.eq("clinic_id", clinicId)` em todos os `.update()`, `.delete()` e `.select().eq("id")` nos módulos Agenda, Financeiro, Serviços, Pacientes | 🔴 Crítico | M |
| 2 | Adicionar `WITH CHECK (clinic_id = get_user_clinic_id(auth.uid()))` em todas as políticas UPDATE de `appointments`, `patients`, `medical_records`, `financial_records`, `services`, `notifications` | 🔴 Crítico | M |
| 3 | Remover edge function `verify-clinic` (código morto que vaza usuários) — confirmar que login atual não usa | 🔴 Crítico | P |
| 4 | Corrigir faturamento duplicado no `AppointmentDetailsDialog.handleQuickStatus` (checar existência antes de inserir) | 🔴 Crítico | P |
| 5 | Corrigir filtro `return 1` no Combobox de pacientes do Prontuário | 🔴 Crítico | P |
| 6 | Reduzir GRANTs do `anon` nas tabelas sensíveis: `REVOKE ALL ... FROM anon` e re-GRANT apenas o necessário | 🟠 Alto | P |
| 7 | Remover coluna `password_hash` da view/SELECT policy de `clinics` (ou dropar a coluna se não é mais usada após login single-step) | 🟠 Alto | P |

### 🟠 Sprint 2 — Robustez e integridade

| # | Item | Severidade | Esforço |
|---|---|---|---|
| 8 | Edge function agendada (cron) para marcar assinaturas vencidas server-side | 🟠 Alto | M |
| 9 | Rate-limit + CAPTCHA (Turnstile) em `register-clinic` | 🟠 Alto | M |
| 10 | Constraint no Postgres para conflito de horário em `appointments` (EXCLUDE USING gist) | 🟠 Alto | M |
| 11 | Bloquear `must_change_password` server-side via RLS ou middleware em edge functions | 🟠 Alto | P |
| 12 | Validação de dígito verificador CPF/CNPJ em `lib/masks.ts` | 🟡 Médio | P |
| 13 | Restringir CORS das edge functions a domínios conhecidos | 🟡 Médio | P |
| 14 | Reescrever policies em `profiles`/`user_roles` para `TO authenticated` | 🟡 Médio | P |
| 15 | Corrigir perfil órfão com `clinic_id NULL` | 🟡 Médio | P |

### 🟡 Sprint 3 — UX / features complementares

| # | Item | Prioridade | Esforço |
|---|---|---|---|
| 16 | Grade visual da agenda (semana/mês) | Alta | G |
| 17 | Anexos em prontuário (storage) | Alta | G |
| 18 | Geração de PDF timbrado (receita/atestado) | Alta | M |
| 19 | Impedir agendamento retroativo + validação valor > 0 no financeiro | Média | P |
| 20 | Cálculo de idade usando `date-fns/differenceInYears` | Baixa | P |
| 21 | Log de auditoria (`audit_log` table + triggers) | Média | G |

### 🟢 Backlog futuro

- Integração de pagamento real (Stripe/Asaas)
- Envio real de lembretes (WhatsApp/SMS/e-mail)
- Portal do paciente
- Prescrição eletrônica com assinatura digital
- Telemedicina, TISS/TUSS, app mobile

---

## Próximo passo sugerido

Recomendo começar pelo **Sprint 1** (7 itens, ~1 dia de trabalho), que fecha todas as vulnerabilidades multi-tenant. Se você aprovar este relatório, sugiro que na próxima mensagem eu abra um plano de implementação focado só nesses 7 itens críticos, para você aprovar e eu executar.

Este é um relatório de diagnóstico — nenhum código foi alterado. Aprovar apenas confirma que você leu; a implementação vem em planos separados.
