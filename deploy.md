## Application

- **Name:** todo-avakal
- **Type:** web-service
- **Repository:** github.com/Vimarsh-Koul/todo-avakal
- **Build:** Dockerfile, Dockerfile
- **Runtime port:** 4000

## Environments

### production

- **Production:** true
- **Cloud:** aws
- **Region:** us-east-1
- **Replicas:** 1
- **Auto-scale:** disabled
- **Resources per replica:** 0.5 vCPU, 0.5 GB RAM

### staging

- **Cloud:** aws
- **Region:** us-east-1
- **Replicas:** 1
- **Auto-scale:** disabled
- **Resources per replica:** 0.25 vCPU, 0.5 GB RAM

## Dependencies

### Postgres (postgresql)

- **Version:** 16.4
- **Storage:** 20 GB
- **Backups:** daily, 7 days retention
- **Multi-AZ:** false

### Redis (redis)

- **Version:** 7.2
- **Multi-AZ:** false

## Networking

- **Public:** true
- **TLS:** automatic

## Secrets

- **DATABASE_URL:** auto-populated
- **REDIS_URL:** auto-populated

## Health

<!-- liveness: a dedicated GET /health returning 200 (no DB/Redis hit) would be lighter; add one to server.js when ready -->
- **Liveness:** GET / on port 4000
- **Readiness:** GET /api/todos on port 4000

## Compliance

- **Data residency:** US
- **Encryption at rest:** true
- **Audit retention:** 30 days
