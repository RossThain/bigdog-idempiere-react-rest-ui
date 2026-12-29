# idempiere-react-ui

A React UI for iDempiere over its REST API. It logs in, shows the menu, and opens, edits and saves
standard windows from the Application Dictionary, with callouts, processes, reports and info
windows. It follows the ZK web client's look and behaviour, and every component can be replaced by a
plugin.

It works with a standard iDempiere and the [REST API plugin](https://github.com/bxservice/idempiere-rest),
with no other server changes. It is in development: `tickets/` holds the open work, and
`docs/backend-limitations.md` what the REST API can't do yet.

## Run it

```bash
cp .env.example .env.local   # set IDEMPIERE_SERVER_URL
npm install
npm run dev                  # http://localhost:5173
```

No server to hand? `npm run dev:mock` runs it on recorded GardenWorld data.

Setting up a server to run it against: `docs/contributing.md`.

## Read more

- `AGENTS.md`: project structure, commands and conventions
- `docs/react-ui-and-callouts.md`: how callouts work over REST, and the design decisions
- `docs/backend-limitations.md`: what ZK does that the REST API can't do yet
- `src/samplePlugin/`: an example plugin
- `tickets/`: the roadmap and open work

## License

GPLv2, as iDempiere: see `LICENSE`. Parts with their own terms:

- `packages/idempiere-rest-client/`: MIT, see its `LICENSE`
- `src/theme/fonts/`: Font Awesome Free fonts, [SIL OFL 1.1](https://scripts.sil.org/OFL)
- `src/theme/*.png`: iDempiere's logos, from iDempiere
