# Painel da 3ª CIA PV do 6º BBM

Entrega para avaliação e integração aos painéis da SEPLAN pelo Ten. Hussin. Código derivado da versão publicada **185** do Controle de Vistorias da 3ª CIA PV/6º BBM, em 10/12/2026. Commit de origem `93159aebcae29c3b7988ea68561c51877d8fbf94`. A exportação tem um histórico Git novo e uma base demonstrativa para homologação.

| Área | Caminho | O que integra |
| --- | --- | --- |
| Portal | `/` | Página inicial, navegação, tema e atalhos |
| Georreferenciamento | `/georreferenciamento` | Vistorias, autuadas, liberadas, busca, filtros, mapa de calor e coordenadas |
| Acervo | `/arquivo` e `/arquivo/gerencia` | Consulta de registros, anexos vinculados e gestão do acervo |
| Guia de Vistoria | `/guia` | Roteiro por tipo de projeto e geração de parecer |
| Indicadores | `/metricas` | Indicadores mensais, metas e filtros por unidade |

[Referência visual no painel atual](https://controle-vistorias-3cia.carlosapolinarioboym.chatgpt.site/)

## Subir o código para um repositório privado

Extraia o ZIP e abra o terminal na pasta `painel-3cia-pv-seplan`. Com Git e GitHub CLI instalados:

```bash
gh auth login --hostname github.com
git init -b main
git add .
git commit -m "Importa o painel da 3ª CIA PV para homologação"
gh repo create painel-3cia-pv-seplan --private --source=. --remote=origin --push
```

Se a SEPLAN for a proprietária do repositório, informe `ORGANIZACAO/painel-3cia-pv-seplan` no comando e use uma conta com permissão para criá-lo. Para compartilhar, adicione o usuário do Ten. Hussin em **Settings → Collaborators** ou conceda o acesso pela organização.

## Executar em homologação

Use Node.js 24 e a versão do pnpm indicada no `package.json`. Em um terminal Bash (no Windows, pode ser Git Bash), na raiz do projeto:

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm run build

for migration in drizzle/*.sql; do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB \
    --local --config dist/server/wrangler.json --persist-to .wrangler/state --file "$migration"
done

pnpm start
```

Aplique essas migrações uma vez em banco local vazio. Abra o endereço exibido pelo Wrangler e confira as rotas da tabela. A base de demonstração tem duas vistorias, um processo de acervo e um conjunto de indicadores fictícios. Arquitetura atual: React e Vinext com rotas de servidor, Cloudflare Workers, D1 e Drizzle. O GitHub é o repositório de código. A execução depende de uma hospedagem compatível com essas rotas e com o banco.

## Incorporar aos painéis da SEPLAN

1. **Isolar a homologação.** Suba a aplicação com dados fictícios em ambiente restrito. Cadastre o banco D1 com o nome de binding `DB` e aplique as migrações. Em outra plataforma, adapte o acesso ao banco em `db/` e nas rotas que usam `cloudflare:workers`.
2. **Conectar o acesso institucional.** O painel original recebe identidade pelo serviço de autenticação do Sites. Na SEPLAN, conecte a autenticação institucional às rotas e permissões do painel. O gateway deve controlar os cabeçalhos de identidade. Configure `LOCATION_MANAGER_EMAILS` com os gestores autorizados e valide as permissões de consulta, edição e rotinas de geolocalização antes de usar dados reais.
3. **Configurar as integrações.** Para o acervo gerencial, use credenciais novas e configure `ARCHIVE_ADMIN_LOGIN`, `ARCHIVE_ADMIN_PASSWORD_HASH`, `ARCHIVE_ADMIN_PASSWORD_SALT` e `ARCHIVE_SESSION_SECRET` como segredos da hospedagem. As opções de múltiplos gestores e versão do hash estão em `lib/archive-auth.ts`. Para geração de parecer com IA, configure `OPENAI_API_KEY` e, se necessário, `OPENAI_MODEL`. Para sincronizar indicadores, informe `VITE_METRICS_CSV` na compilação com a fonte aprovada pela SEPLAN. Sem essa configuração, a página usa o arquivo local de indicadores.
4. **Migrar os dados por canal institucional.** O ZIP complementar contém as bases que vinham incorporadas ao código de origem. Para testar essa carga, aplique o conteúdo sobre uma cópia isolada de implantação, com controle de acesso. O arquivo do acervo é carregado pelo navegador, portanto a cópia e o arquivo de dados devem ficar protegidos pela autenticação institucional. Verifique também as permissões dos documentos vinculados.
5. **Transferir o estado operacional do D1.** Solicite uma exportação institucional de `inspections`, `infoscip_events`, `archive_records` e `archive_sequence`. Preserve IDs, vínculos e a sequência do acervo. O ZIP complementar contém as bases estáticas e os arquivos de carga, enquanto o D1 pode ter lançamentos e alterações posteriores, incluindo correções de coordenadas. Gere credenciais administrativas novas no destino. Cache e controle das consultas de geolocalização podem ser reiniciados.
6. **Validar antes de incorporar.** Compare contagens e amostras de registros com a origem. Confira filtros, marcadores, mapa de calor, atalhos de GPS, números e metas, autenticação de gestão e consulta dos documentos. Valide leitores e gestores com perfis diferentes.

A migração foi preparada como cópia independente. O portal publicado continua sendo o ambiente de origem.
