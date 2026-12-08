# CloudCart

CloudCart is a working e-commerce capstone application built from an independent React storefront and three Node.js REST services. The services use PostgreSQL through Prisma, validate requests with Zod, log structured JSON, expose Prometheus metrics, and can be run together with Docker Compose.

## Architecture

```text
Browser → React/Vite storefront
        → product-service (3001): catalog, categories, inventory
        → customer-service (3003): registration, login, customer profile
        → order-service (3002): authenticated orders and checkout
                      ↘ product-service: reserve/release stock
All services → PostgreSQL (one database; central migrations in database/prisma)
```

Each service owns its public API and writes only its bounded data. The initial deployment shares one database with a canonical relational Prisma schema and service-scoped Prisma client schemas; customer, catalog and order operations are separated by service API boundaries. Orders obtain prices from product-service and reserve stock there before persisting order items. When order persistence fails, the service attempts to release the reserved stock and logs failed compensation.

## Requirements

- Docker Desktop with Docker Compose v2 (recommended)
- For running services directly: Node.js 22+, npm, and PostgreSQL 16+

## Run the complete application

1. Copy `.env.example` to `.env` in the project root.
2. Replace `POSTGRES_PASSWORD`, `JWT_SECRET` (at least 32 characters), and `ADMIN_API_KEY` with local values. Do not use the example values outside local development.
3. Start the stack:

   ```powershell
   docker compose up --build
   ```

   Compose waits for PostgreSQL, runs the Prisma migration and idempotent product/category seed, then starts the services and frontend. Open <http://localhost:5173>.

4. Create an account and place an order. Demo catalog products are inserted automatically.
5. Stop the stack with `Ctrl+C`; run `docker compose down` to stop containers. Product/order data is preserved in the `postgres_data` volume. To intentionally remove that data, use `docker compose down -v`.

The sample `.env.example` is for local evaluation only. Never commit `.env` or use development credentials in AWS, Kubernetes, or a shared environment.

## Local development

Create a PostgreSQL database and set `DATABASE_URL` from `.env.example`. The Compose database can also be started by itself with `docker compose up -d postgres`. Generate the shared Prisma client and apply migrations/seed from the database package:

```powershell
cd database
npm install
npm run generate
npm run migrate
npm run seed
```

Install each service package and build before starting each API:

```powershell
cd backend/product-service
npm install
npm run build
npm run dev
```

Repeat for `backend/customer-service` and `backend/order-service`. Use a separate terminal for each service. In another terminal, run the frontend:

```powershell
cd frontend
npm install
npm run dev
```

The Vite development server proxies `/product-api`, `/order-api`, and `/customer-api` to the local service ports. The root Compose `.env.example` uses these same-origin paths; `frontend/.env.example` lists direct local service URLs for development if preferred. Docker builds default to the Nginx routes, which proxy through the Docker network. Set frontend API URL build arguments to public ingress URLs for a browser deployment; browser JavaScript cannot directly resolve private Kubernetes service DNS names.

## Tests and builds

Each component has its own test/build scripts:

```powershell
cd backend/product-service; npm install; npm test; npm run build
cd ..\customer-service; npm install; npm test; npm run build
cd ..\order-service; npm install; npm test; npm run build
cd ..\..\frontend; npm install; npm test; npm run build
```

The service tests exercise validation, authentication, CRUD/checkout paths, health, and metrics using mocked Prisma clients and service boundaries. For a live database check, start Compose and verify each service's `/health` endpoint; the health response includes database connectivity. `docker compose up --build` validates the container build and dependency/startup graph.

## API reference

All success payloads use `{ "data": ... }`; list endpoints may also include `meta`. Errors use `{ "error": { "message": ... } }`.

| Service | Endpoint | Purpose |
|---|---|---|
| Product | `GET /health`, `GET /metrics` | Health and Prometheus metrics |
| Product | `GET /api/categories` | List catalog categories |
| Product | `GET /api/products?search=&category=&page=&limit=` | Search/filter/paginate products |
| Product | `GET /api/products/:id` | Product details |
| Product | `POST /api/products` | Create product (administrator key required) |
| Product | `PATCH /api/products/:id` | Update product (administrator key required) |
| Product | `PATCH /api/products/:id/inventory` | Set stock (administrator key required) |
| Product | `DELETE /api/products/:id` | Delete product (administrator key required) |
| Customer | `GET /health`, `GET /metrics` | Health and Prometheus metrics |
| Customer | `POST /api/auth/register`, `POST /api/auth/login` | Register/login; response includes a 12-hour JWT |
| Customer | `GET/PATCH /api/customers/me` | Read/update the authenticated profile |
| Order | `GET /health`, `GET /metrics` | Health and Prometheus metrics |
| Order | `POST /api/orders` | Create an order from `{ "items": [{ "productId": "...", "quantity": 1 }] }` |
| Order | `GET /api/orders`, `GET /api/orders/:id` | Read only the authenticated customer's orders |
| Order | `POST /api/orders/:id/cancel` | Cancel a pending customer order |
| Order | `PATCH /api/orders/:id/status` | Update status (administrator key required) |

Send `Authorization: Bearer <token>` for customer/order profile operations. Product writes and order status changes require `x-admin-api-key` matching `ADMIN_API_KEY`. The order service uses the same key for private product inventory reservation/release calls.

## Security and operations

- Passwords are stored as bcrypt-compatible hashes (bcryptjs, cost factor 12); raw credentials are not returned.
- JWTs expire after 12 hours. Configure the same high-entropy `JWT_SECRET` for customer-service and order-service.
- Zod validates request bodies and query parameters; Express uses Helmet, a CORS allow-list, JSON body limits, and consistent error responses.
- Use TLS at the ingress/load balancer in deployed environments. Store database/JWT/admin credentials in a secrets manager, not in manifests or images.
- All services expose `http_requests_total`, `http_request_duration_seconds`, `http_errors_total`, `http_active_requests`, and Node.js default CPU/memory process metrics at `/metrics`.
- All services expose `/health`, including database availability. SIGTERM/SIGINT close the HTTP server and Prisma connection.
- Dockerfiles use multi-stage builds; API and frontend runtime images run as non-root. Compose publishes the frontend on 5173 and the APIs on 3001–3003.

## Environment variables

See the root and component `.env.example` files. Important variables include `DATABASE_URL`, `JWT_SECRET`, `ADMIN_API_KEY`, `CORS_ORIGIN`, `PRODUCT_SERVICE_URL`, and the three `VITE_*_API_URL` values. Backend service URLs are runtime-configurable for Kubernetes service DNS. Frontend API URLs are compiled into the browser bundle or routed through the same-origin Nginx proxy.

## Repository layout

```text
frontend/                      React, TypeScript, Vite, Tailwind
backend/product-service/       Catalog and inventory REST API
backend/customer-service/      Registration, login, customer profile
backend/order-service/         Authenticated orders and checkout
database/prisma/               Shared PostgreSQL schema and migrations
database/seed.ts               Idempotent demo categories and products
docker-compose.yml             Local application stack
```
