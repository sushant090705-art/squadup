# SquadUp Backend

## Setup
1. Open this `server` folder in VS Code.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Put your existing MongoDB connection string in `MONGO_URI`.
5. Set a new long random value for `JWT_SECRET`. Never share `.env`.
6. Add Cloudinary keys (`CLOUDINARY_URL`, from the Cloudinary dashboard) for profile photos, squad logos and result screenshots.
7. To read result screenshots automatically, add ONE of:
   - `GEMINI_API_KEY` (free): https://aistudio.google.com/apikey. Free tier has daily limits, and Google may use free-tier content to improve its products.
   - `ANTHROPIC_API_KEY` (paid): Claude Console → API keys. Locally you can instead run `ant auth login`. CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
   Without either, the app falls back to basic in-browser OCR. `RESULT_AI_PROVIDER=gemini|claude` forces one.
8. Run `npm run dev`.

## Image & result endpoints
- `POST /api/uploads/avatar` (form field `image`) / `DELETE /api/uploads/avatar`
- `POST /api/uploads/squads/:id/logo` (form field `image`, owner only) / `DELETE` same path
- `POST /api/scrims/:id/results/extract` (form field `screenshots`, up to 10 images, host only;
  optional `autoPublish=true` publishes the leaderboard when every team was read clearly)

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
