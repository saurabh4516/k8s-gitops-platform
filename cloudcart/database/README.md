# Database

CloudCart uses PostgreSQL and a canonical relational Prisma schema in `prisma/schema.prisma`. The SQL migration is committed under `prisma/migrations`. Each API also has a service-scoped Prisma client schema under `backend/<service>/prisma`; those schemas expose only the models that service owns, while the canonical database migration retains cross-service foreign keys.

Set `DATABASE_URL` to a PostgreSQL connection string before running migrations or seeding:

```powershell
$env:DATABASE_URL = "postgresql://cloudcart:password@localhost:5432/cloudcart?schema=public"
npm install
npm run migrate
npm run seed
```

In Docker Compose the `migrate` one-shot service runs migrations before the APIs start. Never use production database credentials in source control.
