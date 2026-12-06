# Docker PostgreSQL Setup

## Requirements

- Docker Desktop
- Docker Compose

## Configuration

The project uses PostgreSQL 16 running in a Docker container.

Database configuration:

- Database: `campus_lost_found`
- Username: `campus_user`
- Port: `5432`
- Container: `campus-lost-and-found-db`
- Persistent volume: `postgres_data`

## Environment Variables

1. Copy `.env.example` and create a local `.env` file.
2. Set a secure password in `.env`:

```env
POSTGRES_PASSWORD=your_secure_password
```

Never commit the `.env` file to Git.

## Start the Database

Run:

```powershell
docker compose up -d
```

Check the container status:

```powershell
docker compose ps
```

The database should show `healthy` status.

## Stop the Database

To stop and remove the container:

```powershell
docker compose down
```

The named volume is preserved, so database data remains available.

To start the database again:

```powershell
docker compose up -d
```

## Database Connection

When connecting from an application running on the host machine, use:

- Host: `localhost`
- Port: `5432`
- Database: `campus_lost_found`
- Username: `campus_user`
- Password: The value configured in `.env`

Example connection string:

```text
Host=localhost;Port=5432;Database=campus_lost_found;Username=campus_user;Password=your_secure_password
```

## Verify Database Connection

Run:

```powershell
docker exec -it campus-lost-and-found-db psql -U campus_user -d campus_lost_found
```

Inside PostgreSQL, execute:

```sql
SELECT current_database(), current_user;
```

To list tables:

```sql
\dt
```

## Data Persistence

The PostgreSQL data is stored in the named Docker volume `postgres_data`.

Running `docker compose down` does not delete this volume.

**Warning:** Running `docker compose down -v` removes the volume and permanently deletes the database data stored in it.

## Health Check

Docker automatically checks whether PostgreSQL is ready using `pg_isready`.

The container should display `healthy` when the database is ready to accept connections.
## Run the Backend with the Compose Database

Run these commands from the folder containing WebApplication1.csproj.

### 1. Start PostgreSQL

Create your local .env file from .env.example if it does not exist.
Set POSTGRES_PASSWORD to your own password.

```powershell
docker compose up -d
docker compose ps
```

Wait until the database is healthy.

### 2. Configure the Backend Connection

The backend does not automatically read the Compose .env file.
Configure its connection separately through .NET User Secrets.

Replace YOUR_PASSWORD with the same password used in .env.
Do not commit or share the real connection string.

```powershell
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=campus_lost_found;Username=campus_user;Password=YOUR_PASSWORD" --project WebApplication1.csproj
```

### 3. Apply Migrations

```powershell
dotnet tool restore
dotnet ef database update --project WebApplication1.csproj
```

The repository uses dotnet-ef 8.0.11 with EF Core 8 packages.

### 4. Start the API

```powershell
dotnet run --project WebApplication1.csproj
```

Use the address printed in the terminal:

- Swagger: /swagger/index.html
- Items: /api/items

An empty database returns [] from GET /api/items.
See api-contract.md for request formats and available endpoints.

### Database Restart

Restarting PostgreSQL interrupts active database connections.
Wait for the database to become healthy before retrying API requests.
If necessary, restart the backend.

The earlier local campus-postgres container uses host port 5433.
This Compose setup uses host port 5432 and a separate named volume.
Data is not automatically transferred between them.