import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

const CDN = "https://cdn.jsdelivr.net/gh/damiadev94/ui-components-v1@main/public/media"

/** Published demos load media from the CDN. Here they use `public/media`. */
const localMedia: Plugin = {
  name: "local-media",
  enforce: "pre",
  transform(code, id) {
    if (id.endsWith(".demo.tsx")) return code.replaceAll(CDN, "/media")
  },
}

export default defineConfig({ plugins: [localMedia, react(), tailwindcss()] })
