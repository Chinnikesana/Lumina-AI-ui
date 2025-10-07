# Backend Setup Instructions

## Prerequisites
1. Python 3.11 or higher
2. PostgreSQL database (local or hosted)

## Setup Steps

### 1. Create Virtual Environment
```bash
cd backend
python -m venv venv
```

### 2. Activate Virtual Environment
**Windows:**
```bash
venv\Scripts\activate
```

**macOS/Linux:**
```bash
source venv/bin/activate
```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Environment Configuration
Create a `.env` file in the backend directory:
```bash
cp env.example .env
```

Edit `.env` file with your database credentials:
```
DATABASE_URL=postgresql+asyncpg://postgres:password@localhost:5432/lumina_db
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=60
ENVIRONMENT=development
```

### 5. Database Setup
Make sure PostgreSQL is running and create the database:
```sql
CREATE DATABASE lumina_db;
```

### 6. Run the Backend
```bash
python main.py
```

Or use the startup script:
```bash
python start.py
```

The API will be available at: http://localhost:8000

### 7. API Documentation
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Testing the API

### Health Check
```bash
curl http://localhost:8000/health
```

### User Signup
```bash
curl -X POST "http://localhost:8000/api/auth/signup" \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "John",
    "last_name": "Doe",
    "email": "john@example.com",
    "password": "password123"
  }'
```

### User Login
```bash
curl -X POST "http://localhost:8000/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "password123"
  }'
```

## Troubleshooting

### Common Issues:
1. **Database Connection Error**: Check if PostgreSQL is running and credentials are correct
2. **Import Errors**: Make sure you're in the backend directory and virtual environment is activated
3. **Port Already in Use**: Change port in main.py or kill the process using port 8000

### Logs:
- Application logs: `logs/app.log`
- Error logs: `logs/error.log`
