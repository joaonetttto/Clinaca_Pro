<div align="center">

# ClinicaPro

### Gestão completa e segura para clínicas

Sistema web multi-clínica para organizar pacientes, agenda, prontuários, serviços, finanças, equipe e resultados em um único lugar.

[![React](https://img.shields.io/badge/React-18-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-38BDF8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Testes-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

[Acessar aplicação publicada](https://meu-tcc.lovable.app)

</div>

---

## Sobre o projeto

O **ClinicaPro** é um sistema de gestão desenvolvido como **Trabalho de Conclusão de Curso (TCC)**. Seu objetivo é centralizar a rotina administrativa e clínica de consultórios e clínicas, reduzindo controles manuais e facilitando o acompanhamento de pacientes, atendimentos e resultados financeiros.

Cada clínica possui seus próprios usuários e dados. O sistema utiliza autenticação, perfis de acesso e regras de segurança no banco para preservar o isolamento entre clínicas e limitar cada usuário às funções compatíveis com seu perfil.

### Para quem é

- Clínicas e consultórios que precisam organizar sua operação.
- Administradores que acompanham equipe, serviços, finanças e indicadores.
- Profissionais de saúde que consultam pacientes, agenda e histórico clínico.
- Recepcionistas responsáveis pelo cadastro de pacientes e pelos agendamentos.

## Principais funcionalidades

| Módulo | Recursos |
| --- | --- |
| **Dashboard** | Indicadores de pacientes, consultas e receitas; gráficos de receitas e despesas, faturamento por profissional e cancelamentos. |
| **Pacientes** | Cadastro e edição, busca por nome ou CPF, dados de contato e endereço, convênio, alergias, observações, histórico e paginação. |
| **Agenda** | Visualizações por dia, semana, mês e lista; filtro por profissional, busca por paciente, controle de status e identificação de conflitos de horário. |
| **Prontuário eletrônico** | Linha do tempo clínica, registro de diagnósticos, prescrições e observações, integração com atendimentos e edição de registros. |
| **Serviços** | Catálogo de procedimentos com preço, duração e status, além de serviços iniciais sugeridos conforme o segmento da clínica. |
| **Financeiro** | Entradas e saídas, parcelamento, formas e situações de pagamento, filtros, paginação, médico responsável opcional em receitas e geração de receita ao concluir consultas. |
| **Relatórios** | Indicadores e gráficos por período e profissional, com exportação em PDF e Excel. |
| **Equipe e usuários** | Cadastro de funcionários, definição de perfil, ativação e desativação, redefinição de senha e troca obrigatória de senha no primeiro acesso. |
| **Notificações** | Central de avisos, preferências por usuário e controle de lembretes relacionados aos atendimentos. |
| **Assinatura** | Período de teste, situação do plano, histórico de pagamentos e área administrativa SaaS para acompanhamento das clínicas assinantes. |
| **Auditoria** | Histórico de ações relevantes com responsável, clínica, módulo, registro, tipo de ação, campos alterados e data e hora. |
| **Identidade visual** | Personalização de logo, cores e tema, com pré-visualização antes da aplicação. |
| **Configurações** | Administração dos dados da clínica, preferências do sistema e permissões. |

### Experiência de uso

- Layout responsivo, com menu em formato de gaveta e tabelas adaptadas para telas menores.
- Busca com carregamento sob demanda e paginação nas principais listagens.
- Indicadores de carregamento e estados vazios padronizados.
- Máscaras e validações para campos como CPF, telefone e valores monetários.
- Confirmação antes de ações destrutivas.
- Página de erro 404 personalizada.

## Perfis de acesso

| Perfil | Acesso principal |
| --- | --- |
| **Administrador da clínica** | Todos os módulos da própria clínica, incluindo Financeiro, Relatórios, Serviços, Equipe, Configurações, Assinatura e Auditoria. |
| **Médico** | Dashboard, Pacientes, Agenda, Prontuário e Notificações. Não acessa os módulos financeiros e administrativos da clínica. |
| **Recepcionista** | Dashboard, Pacientes, Agenda e Notificações. Não acessa Prontuário nem Financeiro. |
| **Super administrador** | Área administrativa SaaS para gestão da plataforma e das assinaturas. |

As restrições são aplicadas tanto na navegação quanto nas regras de acesso aos dados.

## Tecnologias utilizadas

### Front-end

| Tecnologia | Utilização |
| --- | --- |
| **React 18** | Construção da interface e dos componentes reutilizáveis. |
| **TypeScript** | Tipagem e maior segurança durante o desenvolvimento. |
| **Vite** | Ambiente de desenvolvimento e geração da versão de produção. |
| **Tailwind CSS** | Estilização responsiva baseada em utilitários e tokens visuais. |
| **shadcn/ui e Radix UI** | Componentes acessíveis para formulários, diálogos, tabelas e navegação. |
| **React Router** | Navegação e proteção das rotas da aplicação. |
| **TanStack Query** | Consultas, cache, atualização e sincronização dos dados. |
| **React Hook Form e Zod** | Construção e validação de formulários. |
| **Recharts** | Gráficos do dashboard e dos relatórios. |
| **Framer Motion** | Animações e transições de interface. |
| **Lucide React** | Iconografia da aplicação. |
| **date-fns** | Manipulação e formatação de datas. |
| **jsPDF e SheetJS** | Exportação de relatórios em PDF e Excel. |

### Back-end e infraestrutura

- **Lovable Cloud** para banco de dados **PostgreSQL**, autenticação, regras de segurança por linha (RLS) e funções serverless.
- **Row Level Security (RLS)** para aplicar o isolamento por clínica e as permissões por perfil diretamente no acesso aos dados.
- **Edge Functions** para operações administrativas sensíveis, como cadastro e gerenciamento da equipe.
- **Web Crypto API** para operações criptográficas compatíveis com o ambiente das funções serverless.

### Qualidade e testes

- **Vitest** e **Testing Library** para testes automatizados.
- **ESLint** para análise estática e padronização do código.

## Arquitetura e organização

```text
clinicapro/
├── public/                    # Arquivos públicos e favicon
├── src/
│   ├── components/            # Componentes de interface e diálogos
│   │   ├── charts/            # Gráficos reutilizáveis
│   │   └── ui/                # Componentes shadcn/ui
│   ├── contexts/              # Autenticação, assinatura e identidade visual
│   ├── hooks/                 # Hooks compartilhados
│   ├── integrations/          # Cliente e tipos gerados do back-end
│   ├── lib/                   # Permissões, máscaras e utilitários
│   ├── pages/                 # Telas e rotas da aplicação
│   ├── test/                  # Configuração e testes automatizados
│   ├── App.tsx                # Rotas e provedores globais
│   └── main.tsx               # Inicialização do React
├── supabase/
│   ├── functions/             # Funções serverless
│   └── migrations/            # Estrutura, regras e políticas do banco
├── drizzle/                   # Apoio ao versionamento de migrações
├── index.html                 # Documento principal e metadados
└── vite.config.ts             # Configuração do Vite
```

## Como executar localmente

### Pré-requisitos

- [Node.js](https://nodejs.org/) 18 ou superior — recomendado: versão LTS atual.
- npm, instalado junto com o Node.js.
- Acesso às credenciais **públicas** do ambiente de back-end utilizado pelo projeto.

### 1. Clonar o repositório

```bash
git clone https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git
cd SEU-REPOSITORIO
```

Substitua `SEU-USUARIO` e `SEU-REPOSITORIO` pelos valores do repositório no GitHub.

### 2. Instalar as dependências

```bash
npm install
```

### 3. Configurar o ambiente

Crie um arquivo `.env` na raiz do projeto:

```env
VITE_SUPABASE_URL="URL_PUBLICA_DO_BACKEND"
VITE_SUPABASE_PUBLISHABLE_KEY="CHAVE_PUBLICA_DO_BACKEND"
```

Esses valores identificam o ambiente e permitem que a interface se comunique com o back-end. Solicite as credenciais públicas ao responsável pelo ambiente ou utilize a configuração fornecida para o projeto.

> **Importante:** nunca coloque chaves administrativas ou senhas no front-end. O arquivo `.env` não deve ser enviado ao GitHub com credenciais reais.

Para usar um ambiente de back-end novo, também é necessário aplicar as migrações e publicar as funções serverless. Essa configuração exige acesso administrativo ao ambiente.

### 4. Iniciar o servidor de desenvolvimento

```bash
npm run dev
```

Acesse [http://localhost:8080](http://localhost:8080).

Para consultar dados existentes, entre com uma conta previamente cadastrada. Nenhuma credencial de acesso é armazenada neste README.

## Comandos disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o ambiente de desenvolvimento. |
| `npm run build` | Gera a versão otimizada para produção na pasta `dist/`. |
| `npm run build:dev` | Gera uma versão usando o modo de desenvolvimento do Vite. |
| `npm run preview` | Visualiza localmente a versão gerada para produção. |
| `npm run lint` | Executa a análise estática do código. |
| `npm test` | Executa os testes automatizados uma vez. |
| `npm run test:watch` | Executa os testes em modo de acompanhamento. |

## Segurança

O projeto adota camadas complementares de proteção:

- Isolamento dos dados por clínica por meio de `clinic_id`.
- Políticas RLS para leitura e escrita conforme clínica e perfil do usuário.
- Proteção das rotas restritas na interface, sem substituir a validação no banco.
- Senhas com no mínimo 8 caracteres, incluindo ao menos uma letra e um número.
- Senhas temporárias individualizadas e troca obrigatória no primeiro acesso.
- Encerramento da sessão após 30 minutos de inatividade, com aviso prévio.
- CPF mascarado nas listagens e buscas realizadas sob demanda no servidor.
- Registro de auditoria para ações e visualizações sensíveis.
- Campos administrativos do perfil protegidos contra alteração pelo próprio usuário.

Mesmo com essas proteções, ambientes reais devem passar por revisão de segurança, gestão adequada de credenciais e testes antes do uso em produção.

## Publicação

A versão publicada está disponível em [meu-tcc.lovable.app](https://meu-tcc.lovable.app).

Novas alterações enviadas ao repositório não atualizam automaticamente o site publicado. Depois de revisar e testar as mudanças, publique uma nova versão pelo ambiente do Lovable.

---

<div align="center">

**ClinicaPro** — tecnologia para simplificar a gestão e apoiar o cuidado com pacientes.

Projeto acadêmico desenvolvido como Trabalho de Conclusão de Curso.

</div>
