# TEAMMY API

Backend for managing student project groups: forming groups, recruitment posts and invitations,
topics and mentors, Kanban boards and backlog, chat (SignalR), announcements, feedback and reports.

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
dotnet ef database update --project Teammy.Infrastructure --startup-project Teammy.Api
dotnet run --project Teammy.Api --launch-profile http
```

Swagger UI: <http://localhost:5126/swagger>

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
| `POST /api/auth/login`                  | `{ "email", "password" }`; JWT in `data.accessToken` |
| `PUT /api/auth/me/password`             | Change your own password                |
| `PUT /api/auth/users/{userId}/password` | Admin sets a user's password            |

Users created by an admin or imported from Excel have no password. They cannot sign in until an admin
sets one.

## Configuration

| Key                         | Purpose                            |
| --------------------------- | ---------------------------------- |
| `ConnectionStrings:Default` | SQL Server connection string       |
| `Auth:Jwt:Key`              | Token signing key                  |
| `Seed:Accounts`             | Development sign-in accounts       |

Outside local development, supply the connection string and a new JWT key through environment variables
(`ConnectionStrings__Default`, `Auth__Jwt__Key`). The key in `appsettings.json` is a placeholder and is
public.
