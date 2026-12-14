# Anna Pet Sitter — Painel de Controle

Sistema web completo em **Java (Spring Boot)** + **PostgreSQL (Docker)** + **HTML / CSS / JavaScript** feito exclusivamente para a rotina de trabalho da **Anna (@annac.medvet)** e acompanhamento administrativo.

## Visão Geral do Sistema

- **Acesso restrito (2 usuários apenas):**
  - `anna` (`PET_SITTER`): painel completo de pets, endereços, agenda, financeiro e checklist.
  - `admin` (`ADMIN`): mesmo acesso operacional + página `/admin` com o histórico de todas as atualizações.
- **Identidade visual:** creme (`#FDF7F0`), areia (`#F4E4D1`), caramelo (`#C6976A`), castanho (`#7B4B2A`) e a logo do cachorrinho com bandana.

### O que o painel faz

- **Hoje (tela inicial):** rota do dia em ordem de horário, com endereço, alerta de medicação, checklist, **Iniciar/Concluir** (registra a hora real), **Mapa**, **WhatsApp** do tutor e **Enviar resumo** (mensagem pronta com o checklist e o relato da visita).
- **Calendário mensal** com navegação por teclado (setas) e versão compacta no celular.
- **Recorrência:** ao agendar, "Repetir esta visita toda semana" gera a série (dias da semana + data final). Ao excluir uma visita da série, dá para apagar só o dia ou este e os próximos.
- **Validações de agenda:** o fim precisa ser depois do início e o painel avisa quando o horário **conflita** com outra visita (dá para agendar mesmo assim).
- **Financeiro do mês:** valor padrão por pet (ajustável por visita), pago × pendente e totais por pet.
- **Pets:** CRUD completo, busca, filtro por região, vacinas, contato do tutor com sugestão de tutores já cadastrados.
- **Segurança:** senhas só pelo `.env`, bloqueio temporário após tentativas de login erradas, cookie de sessão `HttpOnly`/`SameSite`, banco sem porta pública.

## Estrutura de Pastas

```text
annapet_sitter/
├── compose.yaml                         # Orquestração Docker (PostgreSQL + App Java)
├── Dockerfile                           # Build multi-stage Maven + JRE 21
├── pom.xml                              # Spring Boot, Security, JPA, Flyway, PostgreSQL
├── .env.example                         # Variáveis de ambiente de banco e usuários iniciais
└── src/main/
    ├── java/br/com/annapetsitter/panel/
    │   ├── AnnaPetSitterApplication.java
    │   ├── config/
    │   │   ├── DataInitializer.java     # Cria os usuários admin e anna na inicialização
    │   │   └── SecurityConfig.java      # Login, BCrypt e regras de acesso (ADMIN / PET_SITTER)
    │   ├── controller/
    │   │   ├── PageController.java      # Páginas /, /login e /admin
    │   │   ├── PetRestController.java   # CRUD /api/pets
    │   │   ├── AppointmentRestController.java # CRUD /api/appointments + checklist
    │   │   ├── AuditRestController.java # Histórico /api/audit-logs (somente ADMIN)
    │   │   └── GlobalExceptionHandler.java
    │   ├── dto/
    │   │   ├── PetDto.java
    │   │   └── AppointmentDto.java
    │   ├── model/                       # Entidades JPA e Enums
    │   ├── repository/                  # Spring Data JPA Repositories
    │   └── service/                     # Regras de negócio e auditoria
    └── resources/
        ├── application.yml
        ├── db/migration/                # Flyway: V1 (esquema inicial) e V2 (recorrência, financeiro, execução)
        ├── static/
        │   ├── css/styles.css
        │   ├── images/logo-puppy.svg
        │   └── js/dashboard.js
        └── templates/
            ├── index.html               # Tela inicial (Calendário + Pets + Modais CRUD)
            ├── login.html               # Tela de login
            └── admin.html               # Histórico de atualizações para o Admin
```

## Como Rodar com Docker

1. Crie o `.env` a partir do modelo e **preencha todas as senhas** (mínimo de 10 caracteres). A aplicação se recusa a iniciar com senha vazia ou que ainda comece com `troque`:

```bash
cp .env.example .env
```

2. Suba o banco e o painel (o esquema é criado/atualizado pelo Flyway na inicialização):

```bash
docker compose up -d --build
```

3. Acesse `http://localhost:8080` com `anna` ou `admin` e a senha definida no `.env`.

Notas:

- **Trocar senha:** altere `APP_ANNA_PASSWORD`/`APP_ADMIN_PASSWORD` no `.env` e reinicie (`docker compose up -d`); a senha no banco é atualizada.
- **Banco já existente** (criado antes do Flyway): é adotado automaticamente como versão 1 e recebe a migração V2 sem perder dados. Faça um backup do volume antes de atualizar.
- **Acessar o Postgres do próprio computador:** descomente a linha `ports` do serviço `db` no `compose.yaml` (escuta só em `127.0.0.1`).
- **HTTPS:** ao publicar atrás de HTTPS, defina `SESSION_COOKIE_SECURE=true`.
- **Testes:** `mvn test` (usa H2 em memória, não precisa de Postgres).

## Próximas Evoluções Sugeridas

- Upload de foto real de cada pet.
- Tutor como entidade própria (hoje o tutor é copiado em cada pet; o formulário já sugere tutores existentes).
- Paginação da lista de pets e do histórico de auditoria.
- Backup automático diário do volume `annapet_pgdata`.
