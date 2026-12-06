# Database and Docker Test Scenarios

## 1. PostgreSQL Container Startup

**Test:** Start the database using Docker Compose.

Command:
```powershell
docker compose up -d
```

Expected result:
- PostgreSQL container starts successfully.
- Container status becomes `healthy`.

Status: PASSED

## 2. Database Connection

**Test:** Connect to PostgreSQL.

Command:
```powershell
docker exec -it campus-lost-and-found-db psql -U campus_user -d campus_lost_found
```

Expected result:
- PostgreSQL terminal opens successfully.
- The database connection works.

Status: PASSED

## 3. Database Availability

**Test:** Check the current database and user.

SQL:
```sql
SELECT current_database(), current_user;
```

Expected result:
- Database: `campus_lost_found`
- User: `campus_user`

Status: PASSED

## 4. Data Persistence

**Test:** Insert test data, restart the container, and check whether the data remains.

Expected result:
- Test data remains available after restarting the container.

Status: PASSED

## 5. Health Check

**Test:** Check PostgreSQL container health.

Command:
```powershell
docker compose ps
```

Expected result:
- Container status displays `healthy`.

Status: PASSED

## 6. Empty Database

**Test:** Check whether the database contains tables.

Command:
```sql
\dt
```

Expected result:
- No tables are displayed before EF Core migrations are applied.

Status: PASSED
 ## 7. Application Validation (Backend Integration)

**Test:** Run the ASP.NET Core backend connected to the Docker PostgreSQL database.

### 7.1 Valid Listing Creation

- Endpoint: `POST /api/items`
- Expected result: `201 Created`
- Actual result: Listing created successfully with ID 1.
- Status: PASSED

### 7.2 Empty Title Validation

- Endpoint: `POST /api/items`
- Test data: Empty title.
- Expected result: `400 Bad Request`
- Actual result: Validation error: "The Title field is required."
- Status: PASSED

### 7.3 Empty Listing List

- Endpoint: `GET /api/items`
- Expected result: `200 OK` with an empty array (`[]`) when no listings exist.
- Actual result: Empty array returned before creating the test listing.
- Status: PASSED

### 7.4 Retrieve All Listings

- Endpoint: `GET /api/items`
- Expected result: `200 OK`
- Actual result: Existing listing returned successfully.
- Status: PASSED

### 7.5 Retrieve Listing by ID

- Endpoint: `GET /api/items/1`
- Expected result: `200 OK`
- Actual result: Correct listing returned.
- Status: PASSED

### 7.6 PostgreSQL Data Verification

- SQL: `SELECT * FROM "Items";`
- Expected result: Created listing is stored in PostgreSQL.
- Actual result: Listing with ID 1 was found.
- Status: PASSED

## 8. Backend Filters and Sorting Tests

All filter and sorting tests were performed using Swagger UI.

| Test | Request | Expected Result | Actual Result |
|---|---|---|---|
| Search Filter | GET /api/items?search=student | 200 OK | PASSED |
| Color Filter | GET /api/items?color=Blue | 200 OK | PASSED |
| Category Filter | GET /api/items?category=Documents | 200 OK | PASSED |
| Type Filter | GET /api/items?type=1 | 200 OK | PASSED |
| Location Filter | GET /api/items?location=University Library | 200 OK | PASSED |
| EventDate Filter | GET /api/items?eventDate=2026-11-20 | 200 OK | PASSED |
| Date Range Filter | GET /api/items?fromDate=2026-11-20&toDate=2026-11-20 | 200 OK | PASSED |
| Invalid Date Range | GET /api/items?fromDate=2026-11-21&toDate=2026-11-20 | 400 Bad Request | PASSED |
| Sorting | GET /api/items | 200 OK | PASSED |

### Sorting Verification

The API automatically sorts items by creation date in descending order using `OrderByDescending(item => item.CreatedAt)`.

When two items were retrieved, the newest item (ID: 34) appeared first, followed by the older item (ID: 1).

### Test Data

Two items were used to verify filtering and sorting:

- ID 1: Lost Student ID Card
- ID 34: Found Black Backpack

All backend filter and sorting tests passed successfully.
## 9. Integration Verification — 2026-12-06

Verified by Tülin Bayar.

### Environment

- Backend target: net8.0
- Development SDK: 10.0.404
- PostgreSQL: 16, started through Docker Compose
- Database container: campus-lost-and-found-db
- Host database port: 5432
- Backend connection string stored in .NET User Secrets
- Local database password stored in an ignored .env file

### Results

| Test | Observed result | Status |
|---|---|---|
| Apply EF Core migrations to the Compose database | InitialCreate applied successfully; Items table created | PASSED |
| Create an item in the Compose database | Found black backpack created with ID 1 | PASSED |
| Read items through the API | GET /api/items returned the created backpack | PASSED |
| Restart the database container | The same item remained available after restart | PASSED |
| Create an item without eventDate | 400 with "The EventDate field is required." | PASSED |
| Create an item with a valid eventDate | 201 with the created item and Location header | PASSED |
| CORS preflight from http://localhost:5173 | 204 with the matching Access-Control-Allow-Origin header | PASSED |

The eventDate validation and CORS checks were performed before switching
to the new Compose database. Creation and retrieval were then verified
against the Compose database.

### Restart Observation

After restarting PostgreSQL, an API request encountered a transient
database connection error. A subsequent request successfully returned
the existing item. Data was preserved; uninterrupted API availability
during a database restart has not been established.

### Remaining Integration Tests

- Frontend requests from the actual application.
- Matching integration after the code is available.
- Deployment and testing in the cloud environment.