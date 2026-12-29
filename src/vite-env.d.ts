interface ImportMetaEnv {
    readonly VITE_IDEMPIERE_URL?: string;
    readonly VITE_SAMPLE_PLUGIN?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
