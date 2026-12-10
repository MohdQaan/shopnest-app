# ShopNest Demo App

A minimal 3-tier web application:

- **Web (`services/web`)**: Unprivileged Nginx (`nginxinc/nginx-unprivileged:1.30-alpine`) listening on port `8080`, serving static HTML/JS and reverse-proxying `/api/` requests to the API service.
- **API (`services/api`)**: Python 3.12 FastAPI service using `psycopg` v3 and PostgreSQL, running as non-root UID `10001` on internal port `8000`.
- **Database (`db`)**: PostgreSQL (`postgres:16-alpine`) with a named Docker volume (`postgres_data`).

## Running with Docker Compose

1. Create a local `.env` file from the example:

   ```bash
   cp .env.example .env
   ```

   Update the placeholder passwords in `.env` if needed (keep `POSTGRES_*` and `DB_*` credentials aligned).

2. Build and start the stack:

   ```bash
   docker compose up --build
   ```

3. Open the app in your browser at `http://localhost:8081` (override the host port via `WEB_PORT` if needed).

   Only the web service host port (`8081` by default, mapped to container port `8080`) is published to the host; `api` and `db` remain on the internal Compose network.

## Running the Tests

The API unit test for `/healthz` runs without a database:

```bash
cd services/api
python -m venv .venv
source .venv/bin/activate  # On Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
pytest
```
