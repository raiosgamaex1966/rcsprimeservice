// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Base path para hospedagem em subpasta (ex.: shared hosting tipo cPanel/Hostinger).
//
// Como usar:
//   1. Crie um arquivo .env.production na raiz com:
//        VITE_BASE_PATH=/minha-subpasta/
//      (sempre com barra no início E no fim)
//   2. Rode `npm run build` e suba o conteúdo de `dist/` para a subpasta.
//
// Padrão "/" mantém compatibilidade total com a hospedagem da Lovable
// (que já tem fallback SPA automático e não precisa de subpasta).
const BASE_PATH = process.env.VITE_BASE_PATH ?? "/";

export default defineConfig({
  vite: {
    base: BASE_PATH,
  },
});
