# Sistem Presensi Digital STMIK Tazkia

Blockchain-based Student Attendance System for STMIK Tazkia.

## Project Structure

```
├── frontend/       # Next.js 14 application
├── backend/        # NestJS API server
├── contracts/      # Hardhat smart contracts
└── docs/           # Documentation
```

## Tech Stack

- **Frontend**: Next.js 14, TypeScript, TailwindCSS
- **Backend**: NestJS, Prisma, PostgreSQL
- **Blockchain**: Hardhat, Solidity, Ethers.js

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Git

### Installation

```bash
# Install all dependencies
npm run install:all

# Setup environment variables
cp .env.example .env
# Edit .env with your configurations
```

### Development

```bash
# Start frontend
npm run dev:frontend

# Start backend
npm run dev:backend

# Compile contracts
npm run compile:contracts
```

## Environment Variables

Copy `.env.example` to `.env` and configure:

- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secret for JWT tokens
- `CONTRACT_ADDRESS` - Deployed smart contract address

## License

MIT
