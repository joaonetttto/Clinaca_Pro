# Auditoria de segurança — pontos ainda não analisados

Relatório do estado atual (verificado nesta sessão) e proposta de correções. Nada foi alterado.

## Resultado por item

**1. Força bruta no login — RISCO ALTO**
Não existe nenhum controle próprio: o login chama a autenticação direto do navegador, sem contagem de tentativas, sem bloqueio temporário e sem CAPTCHA. Só valem os limites genéricos da plataforma.

**2. Log de auditoria — RISCO ALTO (LGPD)**
Não há nenhuma tabela nem gatilho de auditoria no banco. Hoje não é possível saber quem abriu ou alterou um prontuário ou um lançamento financeiro. Só existem os campos `created_by_user_id` em pacientes e agendamentos. Para dado de saúde isso é insuficiente para rastreabilidade.

**3. Expiração de sessão — RISCO MÉDIO**
A sessão renova o token automaticamente e é persistida no navegador; não há bloqueio por inatividade. Um computador de recepção aberto continua logado indefinidamente.

**4. XSS em texto livre — RISCO BAIXO**
Todo texto (diagnóstico, prescrição, observações, alergias) é renderizado como texto puro pelo React, que já escapa HTML. O único uso de inserção de HTML bruto está num componente de gráfico da biblioteca padrão, com valores gerados internamente (cores) — não recebe entrada do usuário. Sem falha explorável encontrada. Pendência menor: não há limite de tamanho nos campos longos.

**5. RLS em todas as tabelas — OK**
As 15 tabelas do banco estão com RLS habilitado e todas possuem políticas (mínimo 1, máximo 6). O verificador automático do banco não retornou nenhum alerta.

**6. Exposição de dados pessoais — RISCO MÉDIO**
Nenhuma gravação de log com dados de paciente nas funções do servidor. Porém as telas de Prontuário e Financeiro baixam a lista completa de pacientes com CPF para o navegador só para alimentar a busca, inclusive para a recepção; e o CPF é armazenado em texto puro. Exposição maior que a necessária.

**7. Política de senha — RISCO MÉDIO**
Exigência mínima de 6 caracteres, sem exigir variedade de caracteres, no cadastro da clínica, no cadastro de equipe, na redefinição feita pelo admin e na troca obrigatória. A verificação de senha vazada está ativa, mas 6 caracteres é fraco para dado de saúde. Além disso a senha temporária padrão da equipe é conhecida e igual para todos.

**8. Credenciais no front-end — OK**
Nenhuma chave privada, token ou senha no código do navegador. A única chave presente é a pública do backend, protegida pelas regras de acesso. As chaves de serviço são lidas apenas dentro das funções do servidor.

## Gravidade resumida

| Gravidade | Itens |
|---|---|
| Alta | Força bruta no login; ausência de log de auditoria |
| Média | Sem timeout de sessão; CPF trafegando além do necessário; senha mínima fraca |
| Baixa | Falta de limite de tamanho em campos de texto livre |
| Sem problema | RLS em todas as tabelas; credenciais no front-end; XSS |

## Correções propostas (se aprovar, implemento nesta ordem)

1. **Log de auditoria**: nova tabela `audit_logs` (usuário, clínica, tabela, registro, ação, data) com gatilhos em `medical_records`, `financial_records` e `patients` para escrita/alteração, mais registro de leitura de prontuário feito pelo app. RLS: só admin da clínica e super admin leem; ninguém edita ou apaga.
2. **Força bruta**: tabela de tentativas de login por e-mail/IP e função de servidor que bloqueia por 15 minutos após 5 falhas, com mensagem clara na tela de login.
3. **Timeout de inatividade**: encerrar a sessão após 30 minutos sem interação, com aviso 1 minuto antes.
4. **Política de senha**: elevar para 8 caracteres com letra e número em todos os pontos (cadastro, equipe, redefinição, troca obrigatória), com indicador de força; senha temporária passa a ser gerada aleatória por funcionário.
5. **Redução de exposição de CPF**: buscas de paciente passam a consultar sob demanda no servidor em vez de baixar a lista inteira; CPF exibido mascarado (•••.456.789-••) fora da ficha do paciente.
6. **Limite de tamanho** nos campos de texto livre do prontuário e observações.

## Detalhes técnicos

- `audit_logs` com `GRANT` explícito e políticas de leitura via função de papel existente; gatilhos `AFTER INSERT/UPDATE` gravando `auth.uid()`, `to_jsonb(OLD/NEW)` reduzido aos campos alterados.
- Tentativas de login registradas por função de borda pública (sem JWT) chamada antes do `signInWithPassword`, para não depender do cliente.
- Timeout implementado em `AuthContext` com escuta de eventos de interação e `signOut` ao expirar.
- Validação de senha centralizada em `src/lib/masks.ts` (ou novo `src/lib/password.ts`) e replicada nas funções `register-clinic`, `register-staff` e `manage-staff`.
