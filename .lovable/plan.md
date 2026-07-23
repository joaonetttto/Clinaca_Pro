# Lembrete automático de consulta por e-mail

Resposta às suas 3 perguntas antes de qualquer código.

## 1. Paciente já tem e-mail cadastrado?

Sim. A tabela `patients` já tem a coluna `email` (opcional, `text | null`), e o formulário de cadastro/edição de paciente já coleta esse campo. **Nada precisa mudar no schema.**

Ponto de atenção: como o campo é opcional, muitos pacientes antigos podem estar sem e-mail. O envio precisa simplesmente pular (silenciosamente, com log) quem não tem e-mail — não é erro, é ausência de dado. Vale um aviso visual futuro no cadastro ("sem e-mail = sem lembrete"), mas isso é polimento, não bloqueia.

## 2. Estratégia técnica mais simples dentro do stack atual

O projeto **já tem toda a base pronta** para isso — não precisamos inventar nada novo:

- Tabela `patient_reminders` já existe, com colunas `reminder_type`, `channel`, `status`, `scheduled_for`, `message`, `appointment_id`, `patient_id`, `clinic_id`.
- A função `createAppointmentReminders()` em `src/lib/notifications.ts` **já insere** dois registros por agendamento: um "confirmation" (imediato) e um "24h_before" (24h antes da consulta), com `channel: "system"` e `status: "pending"`.
- A função `cancelAppointmentReminders()` já marca esses lembretes como `cancelled` quando o agendamento é cancelado.

Ou seja, a fila de lembretes já está sendo alimentada. Só falta o **worker** que consome essa fila e envia e-mail.

Fluxo proposto (mínimo viável):

```text
[Agendamento criado]
   └─> createAppointmentReminders() insere 2 linhas em patient_reminders (já existe)

[pg_cron a cada 5 min]
   └─> chama edge function send-appointment-reminders
        ├─ SELECT * FROM patient_reminders
        │   WHERE status='pending'
        │     AND scheduled_for <= now()
        │     AND channel IN ('system','email')
        ├─ Para cada: busca paciente + agendamento + clínica
        ├─ Se paciente tem email: envia via Resend
        ├─ UPDATE patient_reminders SET status='sent', sent_at=now()
        └─ Se falhar: status='failed', error_message=...
```

Detalhes de escolha:
- **Cron a cada 5 min**, não diário: pega tanto o "confirmation" (imediato) quanto o "24h_before" no momento certo, sem precisar de duas rotinas.
- **Uma única edge function** (`send-appointment-reminders`) processa ambos os tipos e escolhe o template pelo `reminder_type`.
- **Idempotência** garantida pelo próprio `status='pending'` → `sent` (a linha sai da fila depois de enviada).
- Ajuste pequeno no `createAppointmentReminders`: gravar `channel: 'email'` quando o paciente tem e-mail, mantendo `'system'` como fallback. Assim o worker filtra corretamente.
- Ajuste opcional em `NotificationPreferencesDialog`: expor um toggle "enviar lembretes por e-mail ao paciente" a nível de clínica (respeitando o padrão que você já usa em `notification_preferences`).

## 3. Configuração externa que depende de você

**Recomendação:** usar **Lovable Emails** (infra de e-mail nativa da plataforma) em vez de Resend direto. Motivos:

- Já tem fila, retries, DLQ, tabelas de log e suppression list prontas.
- Menos código, menos secrets pra gerenciar, mesma qualidade de entrega.
- Resend continua sendo opção se você quiser explicitamente — respeito a escolha.

Nos dois caminhos você precisa de **um domínio próprio** (não existe remetente compartilhado grátis). O que muda é onde o DNS é configurado.

### Caminho A — Lovable Emails (recomendado)
Você precisa:
1. Ter um domínio (ex: `suaclinica.com.br`). Se não tiver, comprar em qualquer registrador.
2. Passar pelo assistente de configuração de e-mail dentro do Lovable (eu abro pra você no momento da implementação). Ele te dá os registros NS a colocar no seu registrador.
3. Aguardar a verificação DNS (pode levar de minutos a 72h).

Não precisa criar conta em lugar nenhum, não precisa gerar API key manualmente.

### Caminho B — Resend
Você precisa:
1. Criar conta no [resend.com](https://resend.com).
2. Verificar seu domínio lá (adicionar SPF/DKIM no DNS).
3. Gerar uma API key e me avisar — eu peço pra você adicionar em Project Settings → Secrets como `RESEND_API_KEY`.

Nos dois casos, **sem domínio verificado, o envio real não funciona** — só dá pra mandar e-mail de teste pro dono da conta.

## Escopo desta primeira entrega (quando aprovar)

- Ajustar `createAppointmentReminders` para setar `channel='email'` quando paciente tem e-mail.
- Criar edge function `send-appointment-reminders` (worker da fila).
- Criar template de e-mail "Lembrete de consulta" (assunto, corpo com clínica, profissional, data/hora, serviço).
- Agendar via `pg_cron` a cada 5 minutos.
- Painel: nenhuma UI nova nesta primeira leva — status dos envios fica visível em `patient_reminders` e podemos expor depois se você quiser.

Fora de escopo (fica pra depois se quiser): SMS/WhatsApp, template editor visual, reenvio manual pela UI, opt-out do paciente por link.

## O que eu preciso de você antes de programar

1. Confirmar caminho **A (Lovable Emails)** ou **B (Resend)**.
2. Me dizer se você já tem um domínio disponível pra usar como remetente.
3. Confirmar a cadência: **um único lembrete 24h antes** (mais o "confirmation" imediato que já é criado hoje), ou você quer também **1h antes** / **no dia**?
