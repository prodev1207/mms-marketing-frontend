# MMS Marketing Platform

A comprehensive enterprise MMS marketing platform built with Next.js frontend and FastAPI backend for large-scale multimedia campaigns.

## Features

- **Multi-Account Twilio Management**: Support for 5 Twilio accounts with 5 10DLCs each (40K+ daily capacity)
- **Enterprise Authentication**: Secure JWT-based authentication system
- **CSV Upload & Lead Management**: Bulk import contacts with validation and duplicate detection
- **Advanced MMS Composer**: Create multimedia campaigns with intelligent load balancing
- **Queue Management**: Celery-based background processing for large-scale sending
- **Real-time Analytics**: Comprehensive reporting with delivery tracking and cost analysis
- **Campaign Management**: Schedule, monitor, and manage enterprise-scale MMS campaigns

## Tech Stack

### Frontend (Next.js)
- Next.js 14 with App Router
- TypeScript
- Tailwind CSS v4
- shadcn/ui components
- Recharts for analytics
- SWR for data fetching

### Backend (FastAPI)
- FastAPI with async support
- PostgreSQL database with SQLAlchemy ORM
- Celery + Redis for background tasks
- JWT authentication with bcrypt
- Twilio SDK for multi-account MMS sending
- Alembic for database migrations
- Docker support for deployment

## Quick Start

### Prerequisites
- Node.js 18+ and npm
- Python 3.9+
- PostgreSQL database
- Redis server
- Twilio accounts (up to 5 supported)

### 1. Clone and Setup Frontend

\`\`\`bash
# Clone the repository
git clone <your-repo-url>
cd mms-platform

# Install frontend dependencies
npm install

# Create environment file
cp .env.example .env.local
\`\`\`

### 2. Setup Backend

\`\`\`bash
# Navigate to backend directory
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create environment file
cp .env.example .env
\`\`\`

### 3. Configure Environment Variables

#### Frontend (.env.local)
\`\`\`env
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL=http://localhost:3000
\`\`\`

#### Backend (.env)
\`\`\`env
# Database
DATABASE_URL=postgresql://user:password@localhost/mms_platform

# Security
SECRET_KEY=your-super-secret-key-change-in-production
ACCESS_TOKEN_EXPIRE_MINUTES=30

# Redis (for Celery)
REDIS_URL=redis://localhost:6379/0

# Twilio (configure multiple accounts in the admin panel)
TWILIO_ACCOUNT_SID=your_primary_account_sid
TWILIO_AUTH_TOKEN=your_primary_auth_token

# CORS
ALLOWED_HOSTS=["http://localhost:3000"]
\`\`\`

### 4. Database Setup

\`\`\`bash
# In the backend directory
cd backend

# Run database migrations
alembic upgrade head

# Optional: Create initial admin user
python scripts/create_admin.py
\`\`\`

### 5. Start the Services

#### Terminal 1: Start Redis (required for Celery)
\`\`\`bash
redis-server
\`\`\`

#### Terminal 2: Start FastAPI Backend
\`\`\`bash
cd backend
source venv/bin/activate  # On Windows: venv\Scripts\activate
python main.py
# Backend will run on http://localhost:8000
\`\`\`

#### Terminal 3: Start Celery Worker (for background MMS sending)
\`\`\`bash
cd backend
source venv/bin/activate  # On Windows: venv\Scripts\activate
celery -A app.core.celery worker --loglevel=info
\`\`\`

#### Terminal 4: Start Frontend
\`\`\`bash
# In the root directory
npm run dev
# Frontend will run on http://localhost:3000
\`\`\`

### 6. Access the Platform

1. Open [http://localhost:3000](http://localhost:3000)
2. Register a new account or login
3. Configure your Twilio accounts in the Accounts section
4. Upload contacts via CSV
5. Create and send MMS campaigns

## API Documentation

Once the FastAPI backend is running, visit:
- **Interactive API Docs**: http://localhost:8000/docs
- **ReDoc Documentation**: http://localhost:8000/redoc

### Key API Endpoints

#### Authentication
- `POST /api/v1/auth/login` - User login
- `POST /api/v1/auth/register` - User registration
- `GET /api/v1/auth/me` - Get current user

#### Twilio Account Management
- `GET /api/v1/twilio-accounts` - List configured accounts
- `POST /api/v1/twilio-accounts` - Add new Twilio account
- `PUT /api/v1/twilio-accounts/{id}` - Update account settings
- `POST /api/v1/twilio-accounts/{id}/sync` - Sync phone numbers

#### Contact Management
- `GET /api/v1/contacts` - List contacts with pagination
- `POST /api/v1/contacts/bulk` - Bulk import from CSV
- `PUT /api/v1/contacts/{id}` - Update contact

#### Campaign Management
- `POST /api/v1/campaigns` - Create campaign
- `POST /api/v1/campaigns/{id}/send` - Launch campaign
- `GET /api/v1/campaigns/{id}/status` - Check campaign status

#### Analytics & Reporting
- `GET /api/v1/analytics` - Platform analytics
- `GET /api/v1/reports/campaigns` - Campaign reports

## Database Schema

### Users Table
\`\`\`sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

### Contacts Table
\`\`\`sql
CREATE TABLE contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

### Campaigns Table
\`\`\`sql
CREATE TABLE campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    message TEXT,
    image_url VARCHAR(500),
    status VARCHAR(20) DEFAULT 'draft',
    recipients_count INTEGER DEFAULT 0,
    sent_count INTEGER DEFAULT 0,
    failed_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    sent_at TIMESTAMP
);
\`\`\`

### Message Logs Table
\`\`\`sql
CREATE TABLE message_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
    contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE,
    phone VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    twilio_sid VARCHAR(100),
    error_message TEXT,
    sent_at TIMESTAMP DEFAULT NOW()
);
\`\`\`

## Enterprise Features

### Multi-Account Management
- Support for up to 5 Twilio accounts
- Each account can have up to 5 10DLC phone numbers
- Automatic load balancing across accounts and numbers
- Real-time capacity monitoring and rate limiting

### Queue Management
- Celery-based background processing
- Configurable batch sizes (500-5000 messages)
- Rate limiting (50-300 messages per minute)
- Priority queuing (low, normal, high)
- Automatic retry logic with exponential backoff

### Analytics & Reporting
- Real-time delivery tracking
- Cost analysis and billing reports
- Campaign performance metrics
- Daily/weekly/monthly summaries
- Export capabilities for external reporting

## Docker Deployment

### Using Docker Compose

\`\`\`bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
\`\`\`

The Docker setup includes:
- FastAPI backend with auto-reload
- PostgreSQL database
- Redis for Celery
- Celery worker for background tasks

## Production Deployment

### Backend (FastAPI)
Recommended platforms:
- **Railway**: Easy deployment with PostgreSQL and Redis add-ons
- **Render**: Free tier available with managed PostgreSQL
- **DigitalOcean App Platform**: Scalable with managed databases
- **AWS/GCP/Azure**: Full control with managed services

### Frontend (Next.js)
- **Vercel**: Optimal for Next.js with automatic deployments
- **Netlify**: Alternative with good Next.js support
- **Railway/Render**: Full-stack deployment options

### Environment Variables for Production
Make sure to set secure values for:
- `SECRET_KEY`: Use a strong, random key
- `DATABASE_URL`: Production database connection
- `REDIS_URL`: Production Redis instance
- `ALLOWED_HOSTS`: Your frontend domain(s)

## Monitoring & Maintenance

### Health Checks
- Backend health: `GET /health`
- Database connectivity: `GET /api/v1/health/db`
- Redis connectivity: `GET /api/v1/health/redis`

### Logging
- Application logs: Structured JSON logging
- Celery task logs: Background job monitoring
- Twilio webhook logs: Delivery status tracking

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details.
