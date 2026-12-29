import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Env from "./env/env";
import App from "./App";
import samplePlugin from "./samplePlugin";

const plugins = Env.samplePlugin ? [samplePlugin] : [];

// This repo's own dev entry: the one place build-time settings are read. An app using the UI
// renders `App` with its own.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
      <App hostUrl={Env.hostUrl} plugins={plugins} />
  </StrictMode>,
)
