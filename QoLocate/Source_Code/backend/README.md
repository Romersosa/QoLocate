# QoLocate Backend API

FastAPI backend for the QoLocate Quality of Life Prediction application.

## Prerequisites

- Python 3.11+
- PostgreSQL with pgvector extension
- Redis
- Ollama (for local LLM inference)

## Setup

1. **Create virtual environment:**
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

2. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure environment:**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your actual configuration.

4. **Set up PostgreSQL with pgvector:**
   ```sql
   CREATE EXTENSION vector;
   ```

5. **Run migrations (when implemented):**
   ```bash
   alembic upgrade head
   ```

## Running the Server

### Development
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Production
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

## API Documentation

Once running, visit:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Project Structure

```
backend/
├── app/
│   ├── api/
│   │   └── v1/
│   │       ├── endpoints/      # API endpoints
│   │       └── router.py       # API router
│   ├── core/
│   │   ├── config.py          # Configuration
│   │   └── security.py        # Security utilities
│   ├── models/                 # SQLAlchemy models
│   ├── schemas/                # Pydantic schemas
│   ├── services/              # Business logic
│   │   ├── auth_service.py
│   │   ├── city_service.py
│   │   ├── qol_service.py
│   │   └── ai_service.py
│   ├── ml/                    # ML components
│   │   ├── embeddings.py
│   │   ├── llm.py
│   │   └── qol_computation.py
│   └── main.py               # FastAPI app
├── workers/                   # Celery workers
├── data/                      # Data processing scripts
├── tests/                     # Test files
├── requirements.txt
└── Dockerfile
```

## API Endpoints

### Authentication
- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - Login
- `POST /api/v1/auth/logout` - Logout
- `GET /api/v1/auth/me` - Get current user

### Users
- `GET /api/v1/users/preferences` - Get user preferences
- `PUT /api/v1/users/preferences` - Update preferences

### Cities
- `GET /api/v1/cities` - Get all cities
- `GET /api/v1/cities/{id}` - Get city by ID
- `GET /api/v1/cities/{id}/qol` - Get city QoL scores
- `GET /api/v1/cities/compare` - Compare cities
- `GET /api/v1/cities/rankings` - Get rankings

### AI Insights
- `POST /api/v1/insights/explain` - Generate city insight
- `POST /api/v1/insights/compare` - Compare cities insight
- `POST /api/v1/insights/recommend` - Get recommendations
- `GET /api/v1/insights/similar/{id}` - Get similar cities

## Running Background Workers

```bash
celery -A workers.tasks worker --loglevel=info
```

## Testing

```bash
pytest
```

## Docker

```bash
docker build -t qolocate-api .
docker run -p 8000:8000 qolocate-api
```
