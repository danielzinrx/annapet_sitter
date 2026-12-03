# Anna Pet Sitter — Painel de Controle

Sistema web completo em **Java (Spring Boot)** + **PostgreSQL (Docker)** + **HTML / CSS / JavaScript** feito exclusivamente para a rotina de trabalho da **Anna (@annac.medvet)** e acompanhamento administrativo.

## Visão Geral do Sistema

- **Acesso Restrito (2 usuários apenas):**
  - `anna` (`PET_SITTER`): acesso ao painel completo de pets, endereços e calendário de passeios/visitas.
  - `admin` (`ADMIN`): mesmo acesso operacional + página exclusiva `/admin` com histórico de todas as atualizações feitas no sistema.
- **Identidade Visual:**
  - Paleta inspirada no material da Anna: creme (`#FDF7F0`), areia/bege (`#F4E4D1`), caramelo (`#C6976A`), marrom castanho (`#7B4B2A`) e logo de cachorrinho com bandana (`logo-puppy.svg`).
- **Funcionalidades da Tela Inicial:**
  - Botão **`+ Cadastrar Pet`** no canto superior direito.
  - **Calendário mensal interativo** com os dias de passeios, visitas, alimentação e checklist rápido de cuidados (`Ração/Água`, `Passeio`, `Carinho`).
  - **Lista de Pets abaixo do calendário** com busca, filtro por região (`Arniqueiras`, `Águas Claras`, `Areal`, `Outra`), endereço completo de busca/visita, instruções de acesso (portaria/chave), medicações, link rápido para **Google Maps** e **WhatsApp** do tutor, além de CRUD completo (Criar, Visualizar Ficha, Editar, Excluir).

## Estrutura de Pastas

```text
annapet_sitter/
├── compose.yaml                         # Orquestração Docker (PostgreSQL + App Java)
├── Dockerfile                           # Build multi-stage Maven + JRE 21
├── pom.xml                              # Dependências Spring Boot, Security, JPA, PostgreSQL
├── .env.example                         # Variáveis de ambiente de banco e usuários iniciais
├── db/
│   └── init.sql                         # Schema SQL inicial (app_users, pets, care_appointments, audit_logs)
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

1. Crie o arquivo `.env` a partir do modelo e defina suas senhas reais:

```bash
cp .env.example .env
```

2. Suba o banco SQL e o painel Java:

```bash
docker compose up -d --build
```

3. Acesse no navegador:
- Painel: `http://localhost:8080`
- Login padrão definido em `.env.example` (altere no `.env` antes de usar):
  - **Anna:** usuário `anna` / senha configurada em `APP_ANNA_PASSWORD`
  - **Admin:** usuário `admin` / senha configurada em `APP_ADMIN_PASSWORD`

## Próximas Evoluções Sugeridas

- Upload de foto real de cada pet (armazenada em volume Docker ou S3/MinIO).
- Relatório diário com resumo para enviar no WhatsApp do tutor após concluir o cuidado.
- Recorrência automática de passeios (ex: toda segunda, quarta e sexta).
- Backup automático diário do volume `annapet_pgdata`.

