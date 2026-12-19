# Campus Lost and Found

A campus lost-and-found application built with ASP.NET Core, Entity Framework Core, PostgreSQL, and a JavaScript frontend. The project includes a REST API, database migrations, Docker-based local deployment, and a completed AWS deployment using EC2, RDS, and S3.

**Backend development:** [Tülin Bayar](https://github.com/tulin-bayar) implemented the item API, filtering and search, EF Core persistence and migrations, S3 photo endpoints, and real API integration. Individual contributions are documented [below](#team-members-and-individual-contributions).

**Deployment status:** The application was deployed and manually demonstrated on AWS. Cloud resources were removed after the course submission to avoid ongoing costs. There is currently no hosted demo; screenshots document the completed deployment.

## Project Overview

Campus Lost and Found gives students a shared interface for reporting lost or found belongings, browsing item records, and inspecting descriptions and photos. It was developed as a three-person Cloud Based Project.

The implemented workflow connects a browser interface to an ASP.NET Core API and PostgreSQL database. Item photos are stored separately in a private S3 bucket and retrieved through the API. The repository records development through feature branches, commits, pull requests, and manual integration testing.

## Key Features

- Create lost or found item reports with a title, description, category, color, location, and event date.
- List items and retrieve an individual item by ID.
- Combine API filters for type, category, color, location, exact event date, and inclusive date ranges.
- Search item titles and descriptions through the API; return results newest first.
- Browse and filter item cards in the frontend, with item details and image previews.
- Upload one JPEG or PNG photo per item, up to 5 MiB, and view the full-size image.
- Persist records in PostgreSQL using EF Core migrations; persist local database data in a Docker volume.
- Run the database, API, and Nginx frontend with Docker Compose.

### Current scope and limitations

The backend implements item creation, retrieval, filtering, search, and photo upload/retrieval. It does **not** implement authentication, ownership verification, claims, matching, item editing/deletion, photo replacement, or pagination. Frontend login, claim, and matching code includes prototype/mock behavior and is not a completed backend workflow.

The frontend filters the downloaded item list locally; the API additionally supports description search, color filters, and date filters. Photo storage requires separately configured AWS access. The current application is an educational implementation and does not provide production access controls for its item or photo endpoints.

## Technology Stack

| Area | Technologies |
| --- | --- |
| Backend | C#, ASP.NET Core Web API, .NET 8 |
| Persistence | Entity Framework Core 8.0.11, Npgsql, PostgreSQL |
| API exploration | Swagger / OpenAPI through Swashbuckle |
| Frontend | HTML, CSS, JavaScript, Bootstrap 5, Bootstrap Icons |
| Containers | Docker, Docker Compose, multi-stage API build, Nginx |
| Cloud deployment | Amazon EC2, Amazon RDS for PostgreSQL, Amazon S3, IAM roles, security groups |
| AWS integration | AWS SDK for .NET, S3 client |
| Collaboration | Git, GitHub branches and pull requests |

Local Compose uses PostgreSQL 16. The AWS deployment used a separate RDS PostgreSQL instance; local and cloud database engine versions should be checked when reproducing the deployment.

## System Architecture

The diagram represents the completed AWS deployment. Local Compose uses three services on one Docker network instead of separate EC2 and RDS instances.

```mermaid
flowchart TD
    Browser["Browser"]
    Frontend["Frontend EC2: Nginx and static files"]
    API["API EC2: ASP.NET Core container"]
    Database["Amazon RDS: PostgreSQL"]
    Photos["Private Amazon S3 bucket"]
    Role["EC2 IAM role"]

    Browser -->|"HTTP"| Frontend
    Frontend -->|"/api/ reverse proxy over private network"| API
    API -->|"EF Core / Npgsql"| Database
    API -->|"Upload and retrieve photos"| Photos
    Role -.->|"Temporary AWS credentials"| API
```

- Nginx serves the frontend and forwards `/api/` requests to the API.
- PostgreSQL stores item metadata and the S3 object key, rather than image binary data.
- The API retrieves photos from S3 and returns image bytes to the browser. The bucket does not need public object access.
- The AWS deployment used an EC2 IAM role for S3 access instead of embedded access keys.
- Security groups restricted API access to the frontend security group and database access to the API security group.

## Project Structure

| Path | Purpose |
| --- | --- |
| `Controllers/ItemsController.cs` | Item creation, listing, details, filters, and search |
| `Controllers/ItemPhotosController.cs` | S3 photo upload and retrieval |
| `DTOs/CreateItemDto.cs` | Item creation request and validation attributes |
| `Models/` | Item entity and lost/found enum |
| `Data/AppDbContext.cs` | EF Core database context |
| `Migrations/` | Initial schema and photo-key migration |
| `Program.cs` | Controllers, PostgreSQL, CORS, Swagger, and S3 registration |
| `frontend/` | Static frontend, JavaScript, styles, and mock fixtures |
| `frontend/nginx.conf` | Local Compose reverse proxy |
| `frontend/nginx.aws.conf` | Separate-instance AWS reverse proxy |
| `Dockerfile` / `frontend/Dockerfile` | API and frontend container builds |
| `compose.yaml` / `.env.example` | Local services and database password template |
| `docs/images/` | Screenshots accompanying this README |

## API Endpoints

All item routes use the `/api` prefix. Requests and responses use JSON except photo upload and retrieval.

| Method | Endpoint | Purpose | Expected application responses |
| --- | --- | --- | --- |
| `GET` | `/api/items` | List, filter, and search items | `200`; `400` for invalid query binding or reversed date range |
| `GET` | `/api/items/{id}` | Retrieve one item | `200`, `404` |
| `POST` | `/api/items` | Create an item | `201` with a `Location` header; `400` for validation errors |
| `POST` | `/api/items/{id}/photo` | Upload one photo using multipart field `file` | `200`, `400`, `404`, `409` |
| `GET` | `/api/items/{id}/photo` | Retrieve the stored image | `200`; `404` when the item or photo reference is absent |

### Listing and filtering

| Parameter | Behavior |
| --- | --- |
| `type` | `1` for Lost, `2` for Found |
| `category`, `color`, `location` | Case-insensitive exact match; surrounding query whitespace is trimmed |
| `search` | Case-insensitive substring search across title and description |
| `eventDate` | Exact event date in `YYYY-MM-DD` format |
| `fromDate`, `toDate` | Inclusive event-date boundaries |

Filters combine with AND. Within `search`, title and description combine with OR. Empty text filters are ignored. Results are ordered by `CreatedAt` descending, then `Id` descending. A valid query with no matches returns `200 OK` and `[]`.

Example:

```http
GET /api/items?type=1&category=Bag&search=library&fromDate=2026-12-01&toDate=2026-12-07
```

### Creating an item

```json
{
  "title": "Black backpack",
  "description": "A backpack found near the library entrance.",
  "type": 2,
  "category": "Bag",
  "color": "Black",
  "location": "University library",
  "eventDate": "2026-12-07"
}
```

The API generates the ID and UTC creation timestamp. Required fields and enum values are validated through the request DTO and ASP.NET Core model validation. The frontend additionally rejects future event dates; this is not currently a backend validation rule.

### Photo handling

The upload endpoint checks file size and JPEG/PNG signatures rather than trusting the filename. It creates a unique S3 key under `items/{id}/`, then saves that key in PostgreSQL. If saving the database reference fails, the controller attempts to remove the uploaded S3 object. A second photo for an item returns `409 Conflict`.

Item creation and photo upload are separate requests. If photo upload fails, the created item remains available and the frontend displays a warning. Hosting layers may reject oversized requests before controller validation runs.

See [api-contract.md](api-contract.md) for the original item API contract. Its photo-upload status describes an earlier milestone; the photo endpoints above reflect the current implementation.

## Database Design

The application has one domain table, `Items`, managed through EF Core and the Npgsql provider.

| Column | PostgreSQL type | Purpose |
| --- | --- | --- |
| `Id` | `integer`, identity primary key | Item identifier |
| `Title` | `text` | Item title |
| `Description` | `text` | Item description |
| `Type` | `integer` | `Lost = 1`, `Found = 2` |
| `Category` | `text` | Item category |
| `Color` | `text` | Item color |
| `Location` | `text` | Campus location |
| `EventDate` | `date` | Date the item was lost or found |
| `CreatedAt` | `timestamp with time zone` | UTC timestamp initialized by the application |
| `PhotoKey` | nullable `text` | S3 object reference |

`AppDbContext` exposes `DbSet<Item>`. Read endpoints use `AsNoTracking()`; creation and photo-reference updates use asynchronous EF Core operations. The initial migration creates the item schema, and `AddItemPhotoKey` adds the nullable photo reference. No user, claim, or matching tables are implemented.

## Docker and AWS Deployment

### Local Docker Compose

Compose runs PostgreSQL, the API, and the frontend. The API uses a multi-stage .NET 8 build and runs as the image's non-root `app` user. Nginx serves static files and proxies API requests using the Compose service name `api`.

| Service | Local URL / port |
| --- | --- |
| Frontend | `http://localhost:8085` |
| API | `http://localhost:5292/api/items` |
| PostgreSQL | `localhost:5432` |

API and frontend host ports are bound to loopback in the current Compose configuration. PostgreSQL data is kept in the `postgres_data` named volume. Database migrations must be applied explicitly; the API does not automatically migrate on startup.

### AWS deployment completed during the project

The deployment separated the frontend and API onto two EC2 instances, used RDS for item records, and stored photos in private S3 storage. The frontend image supports selecting the AWS Nginx configuration at build time:

```bash
docker build --build-arg NGINX_CONFIG=nginx.aws.conf -t campus-frontend:aws ./frontend
```

Recreating this deployment requires new infrastructure and deployment-specific configuration. Update the API upstream in `frontend/nginx.aws.conf`, the bucket constant in `ItemPhotosController`, and the region in `Program.cs` as needed. Supply the database connection through runtime configuration and grant the API role the required S3 object permissions. Do not copy previous addresses or resource names without checking the new environment.

AWS photo upload is not configured by the default local Compose file. The AWS Nginx configuration permits 6 MiB request bodies; the local Nginx configuration does not include that override. Local photo testing therefore also requires AWS credentials through an appropriate credential provider, an accessible bucket, and a suitable proxy body-size limit.

See [README-Docker.md](README-Docker.md) and [README-AWS.md](README-AWS.md). Some instructions describe earlier milestones; the setup below explicitly starts the database before applying migrations.

## Installation and Setup

Prerequisites: Git, Docker with Docker Compose, and the .NET 8 SDK. These commands use PowerShell and assume port `5432` is available.

### 1. Clone and configure the local database

```powershell
git clone https://github.com/tulin-bayar/campus-lost-and-found.git
cd campus-lost-and-found
Copy-Item .env.example .env
```

Edit `.env` and replace its placeholder with a local PostgreSQL password. Keep this file out of Git.

```powershell
docker compose up -d db
docker compose ps
```

Wait until the database is healthy.

### 2. Restore tools and apply migrations

Use the same password in the following local user-secret connection string. Replace `YOUR_LOCAL_PASSWORD` before running it. The host-based EF command does not read the Compose `.env` file automatically.

```powershell
dotnet restore
dotnet tool restore
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=campus_lost_found;Username=campus_user;Password=YOUR_LOCAL_PASSWORD" --project WebApplication1.csproj
dotnet ef database update
```

### 3. Start the API and frontend containers

```powershell
docker compose up -d --build api frontend
docker compose ps
```

Open `http://localhost:8085`. Verify the API with:

```powershell
Invoke-RestMethod "http://localhost:5292/api/items"
```

Core item creation, listing, and details can be exercised without S3. Photo upload needs the additional configuration described above.

For host-based backend development, run `dotnet run --launch-profile http` after configuring the database. Swagger is then available at `http://localhost:5291/swagger`. Swagger is enabled only in Development, so it is not exposed by the default Production API container.

### 4. Stop the local stack

```powershell
docker compose down
```

This preserves the database volume. `docker compose down -v` also deletes the local database volume and its data.

## Testing

Validation performed during development was manual and integration-focused. The repository does not currently include an automated test project or a CI test pipeline.

Recorded checks include:

- PostgreSQL startup, health checks, connectivity, and volume persistence.
- EF Core migration application and database persistence across restarts.
- Valid item creation, required-field validation, list/details responses, and creation `Location` headers.
- Combined filters, search, inclusive date ranges, invalid range rejection, and newest-first ordering.
- CORS preflight behavior for the configured development origins.
- Frontend item creation, filtering, details, S3 photo upload, persistence after refresh, and full-size photo viewing during the AWS demonstration.
- Successful .NET builds, Docker image builds, and an Nginx configuration check using `nginx -t`.

See [TESTING.md](TESTING.md) for recorded database and backend checks. Its remaining-work notes predate the final frontend/AWS demonstration. These checks are a record of project validation, not a claim that automated regression coverage exists.

## Team Members and Individual Contributions

| Team member | Main contributions |
| --- | --- |
| **[Tülin Bayar](https://github.com/tulin-bayar)** | Backend API and EF Core database implementation; filtering, search, and validation; real frontend/API integration; S3 photo endpoints and full-size viewing integration; API/frontend containerization and AWS deployment; integration verification and deployment documentation. |
| **[Şefeq (Shafag)](https://github.com/sheffiiw)** | Initial HTML/CSS/JavaScript frontend, responsive item cards, forms and detail views, photo selection/preview, and prototype login, claim, and matching screens using mock data. See [PR #12](https://github.com/tulin-bayar/campus-lost-and-found/pull/12). |
| **[Aygül](https://github.com/aygulquliyevha77)** | Initial PostgreSQL Docker Compose setup, environment template, database health/persistence checks and Docker documentation; manual backend filter/sorting verification and test documentation. See [PR #9](https://github.com/tulin-bayar/campus-lost-and-found/pull/9) and [PR #10](https://github.com/tulin-bayar/campus-lost-and-found/pull/10). |

### Tülin Bayar — backend implementation and integration

- Defined the `Item` entity and lost/found enum; implemented `AppDbContext`, PostgreSQL integration, and the initial EF Core migration: [PR #1](https://github.com/tulin-bayar/campus-lost-and-found/pull/1), [PR #2](https://github.com/tulin-bayar/campus-lost-and-found/pull/2).
- Implemented `POST /api/items`, `GET /api/items`, and `GET /api/items/{id}`, including asynchronous persistence, not-found responses, and creation `Location` headers: [PR #3](https://github.com/tulin-bayar/campus-lost-and-found/pull/3), [PR #4](https://github.com/tulin-bayar/campus-lost-and-found/pull/4).
- Built composable EF Core queries for category/color/type/location/date filters, title/description search, date ranges, and deterministic newest-first ordering: [PR #5](https://github.com/tulin-bayar/campus-lost-and-found/pull/5), [PR #6](https://github.com/tulin-bayar/campus-lost-and-found/pull/6), [PR #7](https://github.com/tulin-bayar/campus-lost-and-found/pull/7), [PR #8](https://github.com/tulin-bayar/campus-lost-and-found/pull/8).
- Prepared backend integration with required event-date validation, development CORS, API documentation, and manual integration records: [PR #11](https://github.com/tulin-bayar/campus-lost-and-found/pull/11), [PR #13](https://github.com/tulin-bayar/campus-lost-and-found/pull/13).
- Connected frontend listing, creation, and details to the real API, including numeric enum conversion and validation-error display: [PR #14](https://github.com/tulin-bayar/campus-lost-and-found/pull/14).
- Containerized the API and frontend and integrated them with Compose: [commit 8e048419](https://github.com/tulin-bayar/campus-lost-and-found/commit/8e048419).
- Implemented S3 upload/retrieval, file checks, duplicate-photo rejection, the `PhotoKey` migration, and frontend photo viewing: [commit f0d12deb](https://github.com/tulin-bayar/campus-lost-and-found/commit/f0d12deb).
- Configured and verified the AWS deployment, documented the frontend proxy configuration, and fixed static-file permissions in the frontend image: [commit cd11d293](https://github.com/tulin-bayar/campus-lost-and-found/commit/cd11d293).

Development used feature branches and pull requests to integrate incremental changes into `main`. Contributions above distinguish implementation authorship from the account that opened or merged a pull request; linked commits identify Tülin's final Docker, S3, and deployment-documentation changes.

## Screenshots

Captured from the working application during the completed AWS deployment. These images document historical application behavior; the cloud environment has since been removed.

### Item list

Lost and found reports with item metadata, category-based placeholders, and an uploaded photo.

![Item list with lost and found records](docs/images/item-list.png)

### Filtering

The frontend list filtered to show found items.

![Frontend filtered to found items](docs/images/item-filter.png)

### Item details and photo viewing

An item detail view displaying its uploaded image. Clicking the image opens the full-size photo through the API.

![Item detail view with an uploaded photo](docs/images/item-detail.png)

## Documentation

- [Docker and PostgreSQL notes](README-Docker.md)
- [AWS frontend deployment notes](README-AWS.md)
- [Manual testing records](TESTING.md)
- [Original item API contract](api-contract.md)

