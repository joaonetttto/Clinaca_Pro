# Teste de permissões por perfil (somente análise)

Nenhum código ou dado será alterado, com uma exceção: o passo 3 cria registros de teste.

## Contas (clínica "cinica neto")
- Admin: daniel.carvalho@example.com
- Médico e recepcionista: um funcionário ativo de cada função, escolhido no banco.
- O login será feito por sessão gerada, sem trocar a senha de ninguém. Assim, a troca obrigatória de senha continua ligada.

## Passos por perfil
1. **Menu:** registrar os itens que aparecem na barra lateral (com captura de tela).
2. **Acesso por endereço direto:** abrir cada tela pelo endereço digitado (Financeiro, Usuários, Log de Auditoria, Relatórios, Prontuário, Configurações, Identidade Visual, Minha Assinatura, Admin SaaS) e anotar se ela abre, redireciona ou fica vazia.
3. **Ações permitidas:**
   - Recepcionista: criar paciente e agendamento.
   - Médico: abrir e criar prontuário.
   - Admin: abrir Usuários e Financeiro.
   - Os registros de teste ficam marcados como "TESTE PERMISSAO" e são listados no final para você decidir se apaga.
4. **Banco de dados:** ler as regras de acesso de cada tabela. Depois, com a sessão de cada perfil, consultar diretamente as tabelas sensíveis (financeiro, prontuário, registros de auditoria, funções de usuário, assinaturas). Isso mostra se os dados vazam mesmo quando a tela está escondida.

## Entrega
- Tabela perfil x tela/ação com o resultado real: Permitido, Bloqueado ou Brecha.
- Lista de divergências classificadas por gravidade (Crítica, Alta, Média, Baixa), cada uma com a evidência.
- Nenhuma correção nesta etapa.
