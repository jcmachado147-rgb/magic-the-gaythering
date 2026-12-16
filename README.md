# MAGIC: THE GAYTHERING

Aplicação web pública para organização do campeonato, com área administrativa protegida e banco de dados persistente.

## O que está incluído

- Site público com classificação, equipes e calendário.
- Login de administrador por e-mail e senha.
- Cadastro de 12 ou 15 participantes.
- Sorteio aleatório de trios.
- Geração de calendário todos contra todos.
- Registro de escalação por formato e resultado de cada MD3.
- Pontuação automática: 1 ponto por MD3 vencida.
- Banco PostgreSQL no Supabase com políticas RLS.

## Tecnologias

- React + Vite
- Supabase (PostgreSQL e autenticação)
- Vercel (hospedagem sugerida)

## 1. Criar o banco no Supabase

1. Acesse https://supabase.com/ e crie uma conta gratuita.
2. Crie um projeto chamado `magic-the-gaythering`.
3. Abra **SQL Editor** no painel do projeto.
4. Cole e execute todo o conteúdo de `supabase/schema.sql`.
5. Em **Project Settings > API**, copie a Project URL e a chave `anon`/publishable. Nunca use a chave `service_role` no site.

## 2. Criar o usuário administrador

1. No Supabase, abra **Authentication > Users**.
2. Crie um usuário com seu e-mail e uma senha forte.
3. Copie o UUID desse usuário.
4. No SQL Editor, execute o comando abaixo substituindo o UUID:

```sql
insert into public.admin_users (user_id)
values ('COLE-AQUI-O-UUID-DO-USUARIO');
```

Somente usuários nessa tabela terão permissão para alterar o campeonato.

## 3. Executar o site localmente

Instale Node.js LTS: https://nodejs.org/

Na pasta do projeto, execute:

```bash
npm install
```

Copie `.env.example` para `.env` e preencha:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=SUA_CHAVE_ANON_PUBLICA
```

Depois execute:

```bash
npm run dev
```

O terminal mostrará o endereço local para abrir no navegador.

## 4. Publicar gratuitamente na Vercel

1. Crie uma conta em https://github.com/ e envie esta pasta para um repositório.
2. Crie uma conta em https://vercel.com/ e importe o repositório.
3. Mantenha o framework como Vite. Build command: `npm run build`. Output directory: `dist`.
4. Em **Environment Variables**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
5. Clique em Deploy. A Vercel fornecerá um endereço público `*.vercel.app`.

O site público poderá ser compartilhado com os participantes. O login administrativo ficará na aba Administração.

## Regras e observações

- O sistema aceita 12 ou 15 jogadores: 4 ou 5 trios.
- Cada trio enfrenta todos os demais uma vez.
- Cada confronto contém Pauper, Commander Duel e Legacy 150.
- Cada resultado MD3 vencedor vale 1 ponto para o trio.
- A classificação pública soma as vitórias MD3.
- O organizador deve conferir que cada jogador dispute os três formatos ao longo do campeonato.
- O sistema ainda não bloqueia automaticamente escalações repetidas nem valida a distribuição dos três formatos por jogador.
- A primeira versão não possui edição/exclusão individual de participantes ou exportação de relatórios.
- O plano gratuito de cada serviço tem limites, condições e políticas que podem mudar. Confira os termos atuais antes de usar.

## Segurança

- Não coloque a chave `service_role` no frontend.
- A chave pública `anon`/publishable é usada no frontend em conjunto com as políticas RLS.
- A tabela `admin_users` determina quem pode modificar os dados.
- Use senha forte e mantenha o acesso ao painel Supabase protegido.
