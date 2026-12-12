# SquadUp Backend

## Setup
1. Open this `server` folder in VS Code.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Put your existing MongoDB connection string in `MONGO_URI`.
5. Set a new long random value for `JWT_SECRET`. Never share `.env`.
6. Run `npm run dev`.

## Test
- `GET http://localhost:5000/api/health`
- `POST http://localhost:5000/api/auth/register`
  JSON body:
  `{ "username": "player_one", "email": "player@example.com", "password": "A-strong-test-password" }`
- `POST http://localhost:5000/api/auth/login`
  JSON body:
  `{ "email": "player@example.com", "password": "A-strong-test-password" }`
- `GET http://localhost:5000/api/auth/me` with header:
  `Authorization: Bearer YOUR_TOKEN`

Passwords are hashed before storage. Do not commit `.env` or share tokens/passwords.
