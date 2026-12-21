# RoadSense REST API

All endpoints are under `/api`, JSON in/out (uploads use `multipart/form-data`). Auth is an HTTP-only `rs_session` cookie (JWT) set by login/register.
Errors: `{ "error": "message", "details"?: { field: [msgs] } }` with status 400 validation · 401 not signed in · 403 forbidden · 404 · 409 conflict · 413/415 bad upload · 429 rate limited.
Rate limits are per IP per route (login/register 10–15/min, writes 60/min, reads 240/min).

Roles: `CITIZEN`, `VEHICLE_OWNER` (⊇ citizen), `GOVERNMENT` (own department only), `ADMIN`.

## Auth & profile
| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/auth/register` | public | `{name,email,phone?,password,accountType: CITIZEN\|VEHICLE_OWNER}` |
| POST | `/auth/login` | public | `{email,password}` → `{redirect}`; 5 failures lock the account 15 min |
| POST | `/auth/logout` | any | |
| GET/PATCH | `/me` | any | PATCH: `name, phone, alertRadiusM, alertSound, emailAlerts, becomeVehicleOwner` |
| GET | `/config` | any | integration status, map defaults, severity thresholds |

## Potholes (citizen / owner)
| Method | Path | Notes |
|---|---|---|
| GET | `/reports?scope=mine\|community\|map&severity=&status=&q=&lat=&lng=&radius=&page=` | public-safe fields only (reporter first name; no contact data) |
| POST | `/reports` | multipart: `data` (JSON: latitude, longitude, address, area, city, severity, description, occurredAt, notifyDepartment, force, detection?) + `photos[]` (1–6). Returns `409 {duplicate:true,duplicates:[…]}` when a report exists within the duplicate radius unless `force:true` |
| GET | `/reports/{id or code}` | details + status history |
| PATCH/DELETE | `/reports/{id}` | owner only, only while `SUBMITTED` |
| POST | `/reports/{id}/vote` | `{type: STILL_EXISTS\|REPAIRED, on}` community confirmation |
| POST | `/detect` | multipart `image` → detection result or `{mode:"demo"}` (see DETECTION_API.md) |
| GET | `/alerts?lat&lng&radius` | nearby potholes (high severity first) with `alreadyAlerted`; without coords → alert history |
| POST | `/alerts` | `{reportId,distanceM}` record an alert (de-duplication) |
| POST | `/route` | `{from:{lat,lng},to:{lat,lng}}` → alternatives ranked by known potholes (needs `ROUTING_URL`) |
| GET | `/geocode?q=` or `?lat&lng` | needs `GEOCODER_URL` |
| GET | `/stats?lat&lng` | home dashboard aggregates |
| GET/PATCH/DELETE | `/notifications` | PATCH `{ids}` or `{all:true}` |
| GET | `/files/{key}` | uploaded images |

## Vehicle damage (VEHICLE_OWNER)
`GET/POST /vehicle-damage` (POST multipart `data` + `photos[]`) · `GET/PATCH/DELETE /vehicle-damage/{id}` · `POST/DELETE /vehicle-damage/{id}/estimates` (quotation/invoice upload) · `GET /vehicle-damage/{id}/report` (downloadable report) · `GET /vehicles`.
All totals are owner estimates.

## Government (GOVERNMENT = own department, ADMIN = all)
| Method | Path | Notes |
|---|---|---|
| GET | `/gov/reports` | filters: `q,severity,status,area,from,to,page` |
| GET | `/gov/reports/{id}` | full complaint incl. citizen contact, teams |
| POST | `/gov/reports/{id}` | JSON `{action: review\|verify\|reject\|assign\|start\|resolve\|note, …}`; multipart `file`+`kind=BEFORE\|AFTER` uploads repair photos. Invalid workflow transitions → 409 |
| GET | `/gov/stats`, `/gov/analytics` | live aggregates |
| GET | `/gov/teams` | |
| GET | `/gov/damage`, PATCH `/gov/damage/{id}` | acknowledge/close owner damage reports |

Workflow: `SUBMITTED → UNDER_REVIEW → VERIFIED → ASSIGNED → IN_PROGRESS → RESOLVED`; `REJECTED` (with reason) from the first three. Every change is stored in `ReportStatusHistory`.

## Admin (ADMIN)
`GET/POST /admin/users` · `PATCH /admin/users/{id}` · `GET/POST/PATCH /admin/departments` · `POST/DELETE /admin/teams` · `GET /admin/reports`, `PATCH /admin/reports/{id}` (hide/restore/re-route) · `GET /admin/audit` · `GET/PATCH /admin/settings` · `GET /admin/analytics`.
