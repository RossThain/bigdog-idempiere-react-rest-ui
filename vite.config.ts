import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import restMock from './mock/restMock.js'

export default defineConfig(({ mode }) => {
    const { IDEMPIERE_SERVER_URL, IDEMPIERE_MOCK } = loadEnv(mode, '.', 'IDEMPIERE_')

    return {
        plugins: [react(), restMock(IDEMPIERE_MOCK, IDEMPIERE_SERVER_URL)],
        server: {
            proxy: IDEMPIERE_SERVER_URL && IDEMPIERE_MOCK !== 'replay'
                ? {
                    '/api': { target: IDEMPIERE_SERVER_URL, changeOrigin: true },
                    // ZK's own files, such as the header logo set in ZK_LOGO_SMALL
                    '/webui': { target: IDEMPIERE_SERVER_URL, changeOrigin: true },
                }
                : undefined,
        },
    }
})
