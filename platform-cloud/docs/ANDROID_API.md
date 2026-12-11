# LAZAYNOVA Android integration contract

The Android app must use the same Supabase project as the web app.

Authentication:
- Google OAuth through Supabase Auth.
- Use the official Supabase Kotlin SDK in the Android application.
- Configure an app deep-link redirect URI in Supabase Auth and AndroidManifest.
- Never embed a Supabase service-role key in Android.
- Never store passwords or service-role credentials in the app.

API:
- Base URL: the deployed HTTPS URL of platform-cloud.
- Authorization: Bearer <Supabase access token>.
- GET /v1/me
- GET /v1/engines
- GET /v1/sessions
- POST /v1/sessions
- GET /v1/sessions/{id}/messages
- POST /v1/sessions/{id}/messages
- GET /v1/files
- POST /v1/files (multipart field: file)
- GET /v1/files/{id}/download
- DELETE /v1/files/{id}
- GET /v1/export
- DELETE /v1/data

Do not enable chat send in Android until the native model adapter is connected.
Use the signed-in user's access token; let the SDK refresh the session.
