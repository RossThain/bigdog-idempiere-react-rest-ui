import {StrictMode} from "react";
import {createRoot} from "react-dom/client";
import ThemeProvider from "../theme/ThemeProvider";
import {defaultTheme} from "../theme/default";
import Playground from "./Playground";

// Dev only, at /playground.html: no server and no login. It isn't part of the build.
createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <ThemeProvider theme={defaultTheme}><Playground /></ThemeProvider>
    </StrictMode>,
);
