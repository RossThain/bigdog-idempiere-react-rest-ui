// Settings fixed at build time, from Vite's `VITE_` variables (`.env.example` lists them).
// Read only by `main.tsx`, this repo's dev entry, which hands them to `App` as props: the UI itself
// never reads build-time settings, so an app using it can give its own. What changes at runtime
// (who is logged in, the login context) is in `useEnv`.
const Env = {
    // Where REST calls go. Unset in dev: the page's own origin, so calls go through the Vite proxy.
    hostUrl: import.meta.env.VITE_IDEMPIERE_URL || window.location.origin,
    dev: import.meta.env.DEV,
    // Add the example plugin (`src/samplePlugin/`), to try it.
    samplePlugin: import.meta.env.VITE_SAMPLE_PLUGIN === "true",
} as const;

export default Env;
