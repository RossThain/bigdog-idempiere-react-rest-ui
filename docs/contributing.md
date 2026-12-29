# Running the UI against an iDempiere server

For real work the UI needs one thing: an iDempiere server with the REST API plugin (`bxservice/idempiere-rest`,
bundle `com.trekglobal.idempiere.rest.api`). The Docker setup was used to check the whole UI in
December 2026.

## Without a server

`npm run dev:mock` serves the UI with recorded answers from the GardenWorld demo: log in as anyone,
and look at the windows that were recorded (Sales Order is one). Nothing is saved, and what wasn't
recorded says so. To add a screen, open it under `npm run dev:record` with a GardenWorld server, and
check what changed in `mock/gardenworld.json` before committing it.

For the basic components alone, `npm run dev` and open `/playground.html`.

## 1. An iDempiere server with the plugin, in Docker

The [official image](https://github.com/idempiere/idempiere-docker) does **not** include the REST
plugin, so build one that does.

1. Build the plugin: in a checkout of [idempiere-rest](https://github.com/bxservice/idempiere-rest)
   for the same iDempiere release, `mvn verify`
2. In a new folder, put the plugin's `update-rest-extensions.sh`, its
   `com.trekglobal.idempiere.extensions.p2/target/repository` folder renamed to `rest-p2`, and these
   two files:

`Dockerfile`:

```dockerfile
FROM idempiereofficial/idempiere:13-release
COPY --chown=idempiere:idempiere rest-p2 /tmp/rest-p2
COPY --chown=idempiere:idempiere update-rest-extensions.sh /opt/idempiere/
RUN sh ./update-rest-extensions.sh file:///tmp/rest-p2
```

`compose.yml`, reachable from your own machine only:

```yaml
services:
  postgres:
    image: postgres:16
    environment:
      POSTGRES_PASSWORD: postgres
    volumes:
      - pgdata:/var/lib/postgresql/data
  idempiere:
    build: .
    depends_on:
      - postgres
    ports:
      - "127.0.0.1:8080:8080"
      - "127.0.0.1:8443:8443"
    environment:
      DB_HOST: postgres
volumes:
  pgdata:
```

3. `docker compose up -d --build`. The first start creates the database, which takes a few minutes

`http://localhost:8080/api/v1/health` answers `UP` when it is ready, and ZK is at
`http://localhost:8080/webui/`. The seed database logs in as `GardenAdmin` / `GardenAdmin`
(GardenWorld) or `SuperUser` / `System`.

## 2. An iDempiere server you already have

The plugin's [README](https://github.com/bxservice/idempiere-rest) installs it: copy
`update-rest-extensions.sh` to the iDempiere root folder and run
`./update-rest-extensions.sh <path or URL of the p2 repository>` there. If the bundle stays STARTING,
in the OSGi console (telnet port 12612): `sta com.trekglobal.idempiere.rest.api`.

## 3. The UI

```bash
cp .env.example .env.local   # set IDEMPIERE_SERVER_URL to the server: http://localhost:8080
npm install
npm run dev                  # http://localhost:5173
```

The Vite proxy sends `/api` to `IDEMPIERE_SERVER_URL`, so the browser never calls the server
directly. Log in with a user of the seed database. `VITE_SAMPLE_PLUGIN=true` adds the example
plugin in `src/samplePlugin/`.

Use the server's plain HTTP address: the proxy refuses its self-signed HTTPS certificate unless you
add `secure: false` in `vite.config.ts`.
