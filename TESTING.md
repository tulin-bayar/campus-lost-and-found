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

## 7. Application Validation (Backend Integration Required)

These tests should be completed after the backend API is connected:

- A valid listing can be created.
- A listing with an empty title is rejected.
- An empty listing list is handled correctly.
- Listing data can be retrieved from PostgreSQL.