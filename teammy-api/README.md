# TEAMMY API

Backend for managing student project groups: forming groups, recruitment posts and invitations,
topics and mentors, Kanban boards and backlog, mentor requests and meetings, project schedule and deliverables,
chat (SignalR), announcements and reports.

## Contents

- [Stack](#stack)
- [Conventions](#conventions)
- [Layout](#layout)
- [Run locally](#run-locally)
  - [Using a SQL Server login](#using-a-sql-server-login)
- [Database changes](#database-changes)
- [Sign-in](#sign-in)
- [Configuration](#configuration)

## Stack

- .NET 8, ASP.NET Core, SignalR
- EF Core 8 with SQL Server (LocalDB for development)
- Email and password sign-in, JWT bearer tokens

## Conventions

Read [docs/QUY_CHUAN_BACKEND.md](docs/QUY_CHUAN_BACKEND.md) (Vietnamese) before changing the backend. It covers the
architecture, the `ResponseData<T>` contract, error handling and the rule that error messages and comments
are written in Vietnamese.

## Layout

| Project                 | Contents                                                |
| ----------------------- | ------------------------------------------------------- |
| `Teammy.Domain`         | Domain entities                                         |
| `Teammy.Application`    | Use cases, DTOs, interfaces                             |
| `Teammy.Infrastructure` | EF Core model and migrations, repositories, auth, Excel |
| `Teammy.Api`            | Controllers, SignalR hubs, startup                      |

## Run locally

Requirements: .NET SDK 8 or newer, and SQL Server LocalDB. If only a newer .NET runtime is installed,
set `DOTNET_ROLL_FORWARD=Major` before using the EF tool.

Run these from the `teammy-api` folder:

```powershell
sqllocaldb start MSSQLLocalDB
dotnet tool restore
# Once per machine: a random JWT signing key of at least 32 bytes, kept out of source control.
dotnet user-secrets set "Auth:Jwt:Key" "$([Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 })))" --project Teammy.Api
dotnet ef database update --project Teammy.Infrastructure --startup-project Teammy.Api
dotnet run --project Teammy.Api --launch-profile http
```

Swagger UI (Development only): <http://localhost:5126/swagger>

The frontend dev server (`http://localhost:5173`) is allowed by CORS in `appsettings.Development.json`.

The database is named `Teammy`. To browse it in SSMS, connect to `(localdb)\MSSQLLocalDB`
with Windows Authentication.

### Using a SQL Server login

By default the API connects with Windows Authentication. To use a SQL login instead, keep its password
out of source control by storing the connection string in user secrets, which override
`appsettings.Development.json`:

```powershell
dotnet user-secrets set "ConnectionStrings:Default" "Server=(localdb)\MSSQLLocalDB;Database=Teammy;User Id=teammy;Password=<password>;TrustServerCertificate=True" --project Teammy.Api
```

The login needs the `db_owner` role on the `Teammy` database to apply migrations.

## Database changes

The EF Core model is the source of truth for the schema. After changing it:

```powershell
dotnet ef migrations add <Name> --project Teammy.Infrastructure --startup-project Teammy.Api --output-dir Persistence/Migrations
```

Views, triggers and reference data (roles, majors, positions) live in the
`ViewsTriggersAndReferenceData` migration.

## Sign-in

In the `Development` environment the API creates an active semester and the accounts listed under
`Seed:Accounts` in `appsettings.Development.json`, one per role (admin, moderator, mentor, student).
These passwords are for local use only.

| Endpoint                                | Purpose                                 |
| --------------------------------------- | --------------------------------------- |
| `POST /api/auth/login`                  | `{ "email", "password" }`; JWT in an HttpOnly cookie |
| `PUT /api/auth/me/password`             | Change your own password                |
| `PUT /api/auth/users/{userId}/password` | Admin sets a user's password            |

Moderators enroll students using the semester roster. New students and staff accounts receive a temporary password
once in an Excel file. By default it expires after 14 days. Existing students keep their password when they are
enrolled again. The first sign-in requires a new password before using protected features.

The login response body contains the user and `mustChangePassword`. The JWT is sent only via an HttpOnly cookie.
Changing or resetting a password invalidates existing sessions. Users and admins can also sign out all devices.

## Configuration

| Key                         | Purpose                            |
| --------------------------- | ---------------------------------- |
| `ConnectionStrings:Default` | SQL Server connection string       |
| `Auth:Jwt:Key`              | Token signing key, at least 32 bytes; never in source |
| `Auth:TemporaryPassword:LifetimeDays` | Temporary password lifetime in days, defaults to 14 |
| `Cors:AllowedOrigins`       | Frontend origins allowed to call the API |
| `Seed:Accounts`             | Development sign-in accounts       |

The API refuses to start without `Auth:Jwt:Key` or `Cors:AllowedOrigins`. Outside local development, supply
them through environment variables, for example `ConnectionStrings__Default`, `Auth__Jwt__Key` and
`Cors__AllowedOrigins__0=https://your-frontend.example`.
