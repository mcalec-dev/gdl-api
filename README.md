# gdl-api

> [!NOTE]
> Any version below the last minor version will not be maintained.
> Docker Compose support is in the testing phase. Report any bugs to the issue tracker.

an express api made for gallery-dl downloads.

openapi documentation accessible at the `/docs/` path

install [MongoDB](https://www.mongodb.com/try/download/community) for database storage and [Redis](https://redis.io/download) for caching.

your local directory structure should look like this:

```text
root/              # defined with `BASE_DIR`
└─ collection/
  └─ author/
    ├─ subdir/         # support for subdirectories (`MAX_DEPTH`)
    ├─ image.png       # supports resizing and other image processing (`MAX_BUFFER_SIZE` `MAX_SCALE` `MAX_PIXELS` `IMAGE_CONCURRENCY`)
    ├─ image.png.json  # sidecar json (`SIDECAR_FILE` `SIDECAR_FILE_EXTENSION`)
    ├─ video.mp4       # transcoding support via ffmpeg (`TRANSCODE_VIDEO` `TRANSCODE_AUDIO`)
    ├─ audio.wav
    └─ ...
```

an example dotenv file with every setting and its default is in `.env.example`

## Passwords

A new password needs at least 15 characters and can be at most 72 bytes, which is all bcrypt reads. Any characters are allowed, including spaces.

## Sessions

A session ends after `COOKIE_MAX_AGE` (default 30 days) without a request. Each request starts that time again, so a session in regular use lasts until it is logged out or revoked.

## Pools

Every logged-in user can see all pools. Only the user who made a pool, or an admin, can change or delete it. Pools made before owners were recorded have none, so only admins can change them.

## Search

Search finds any part of a file's name, path, tags or sidecar text. Each record keeps these together in one `searchText` field, so a search reads one field. The first start after an upgrade fills it in before the server listens, which took 10 seconds for 200,000 files and made their records about 30% larger.

## Development checks

Requires Node.js 24 or newer.

```sh
npm ci
npm run check
npm run build
```

`npm run check` runs lint, formatting, and API and browser typechecks.
Production startup uses the generated assets without rebuilding them; run `npm run build` after changing frontend assets and before deployment. The Docker image builds these assets during image creation.

## Scheduled maintenance

The default schedules limit repeated full-tree and per-file checks. Times use the server's local timezone.

| Task | Default schedule |
| --- | --- |
| sync | At startup and daily at 01:00 |
| stats | Daily at 02:00 |
| cleanup | Daily at 03:00 |
| session-cleanup | Daily at 04:00 |
| check-files | Daily at 05:00 |
| sidecar-metadata | Daily at 06:00 |

The stats, cleanup, file-check, and sidecar tasks walk or inspect stored files, so they do not run at startup. Edit cron.json to tune freshness and I/O for slow or network-mounted storage. The startup sync remains enabled to populate the initial inventory; set its startup field to false if startup disk activity is a higher priority than immediate inventory freshness.

The cleanup task removes nothing if `BASE_DIR` is empty, or if more than `CLEANUP_MAX_PERCENT` (default 10) of the indexed files and folders are missing, as happens when a drive isn't mounted. Only this task removes the records of deleted files, so they stay listed in search until it runs. Files and folders whose names start with a dot are hidden: they are not indexed, and the sync removes any records left of them. Files and folders blocked by the `DISALLOWED_*` settings are not shown or served, even if they were indexed before being blocked.

## Docker

The production image uses Node.js 24 (LTS) and listens on port `3030`. MongoDB is required;
Redis is used for caching and sessions when enabled.
The application also needs a writable directory mounted at `BASE_DIR` for filesystem scanning.
Uploaded file contents are stored in MongoDB GridFS, in the database named in `MONGODB_URL`. Older versions always used a database called `gdl`. If yours has another name, earlier uploads are still in the `fs.files` and `fs.chunks` collections of `gdl`.

Build and run the standalone image:

```sh
cp .env.example .env
# Set SESSION_SECRET (at least 32 characters) and adjust MONGODB_URL / REDIS_URL for the standalone container.
docker build -t gdl-api .
docker run --rm --env-file .env \
  -e BASE_DIR=/data \
  -p "127.0.0.1:3030:${PORT:-3030}" \
  -v "$(pwd)/data:/data" \
  gdl-api
```

For a local MongoDB and Redis stack, set `MONGODB_URL=mongodb://mongodb:27017/gdl` and `REDIS_URL=redis://redis:6379` in `.env`, set `SESSION_SECRET` to at least 32 random characters, then run:

```sh
docker compose up --build
```

Compose uses the service names `mongodb` and `redis` automatically and persists application files and MongoDB data in named volumes.
Both commands publish port `3030` on the host's loopback address only, so put a reverse proxy in front to serve other machines. To publish it on every interface instead, remove `127.0.0.1:`, knowing that Docker's published ports get past firewalls such as UFW.

Keep the API at one replica while the in-process cron tasks are enabled, since synchronization, statistics, cleanup, and session cleanup are started by every web process.

Set `BASE_PATH` when serving the application behind a URL prefix such as `/gdl`. The server routes and rendered frontend requests support that prefix;
the reverse proxy must forward the prefix unchanged and terminate HTTPS when production secure cookies are enabled.

Behind a reverse proxy, set `TRUST_PROXY` to its address, such as `loopback` for one on the same host. No `X-Forwarded-*` header is trusted otherwise, so all visitors share one rate limit and production logins fail. In Docker, a proxy on the host arrives from Docker's network rather than loopback, so use `uniquelocal` there.

There are two health checks, both under `/<BASE_PATH>` when prefixed and both returning HTTP `204` when they pass:

- `GET /api/health/` is a liveness check. It confirms that the application is listening, and nothing else. The Docker health check uses it, since restarting the application doesn't bring a database back.
- `GET /api/health/ready` is a readiness check. It returns `503` unless MongoDB answers, and Redis too when sessions are kept there. Point load balancers and uptime monitors at this one.
