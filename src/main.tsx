import * as React from "react"
import { createRoot } from "react-dom/client"
import "./globals.css"
import GradeCompareDemo from "../registry/grade-compare/grade-compare.demo"
import ReelHeroDemo from "../registry/reel-hero/reel-hero.demo"
import { ThemeSheet } from "./theme-sheet"

// Add each new piece here to preview it.
const pages: Record<string, { name: string; Page: React.ComponentType }> = {
  "reel-hero": { name: "Reel Hero", Page: ReelHeroDemo },
  "grade-compare": { name: "Grade Compare", Page: GradeCompareDemo },
  theme: { name: "Theme", Page: ThemeSheet },
}

const readPage = () => {
  const id = location.hash.slice(1)
  return id in pages ? id : undefined
}

function Playground() {
  const [page, setPage] = React.useState(readPage() ?? "reel-hero")
  const [dark, setDark] = React.useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  )

  React.useEffect(() => {
    // Links inside a demo also change the hash. Those must not switch the page.
    const onHash = () => setPage((current) => readPage() ?? current)
    addEventListener("hashchange", onHash)
    return () => removeEventListener("hashchange", onHash)
  }, [])

  React.useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", dark)
  }, [dark])

  const { Page } = pages[page]
  return (
    <>
      <nav className="flex h-12 items-center gap-1 border-b border-border bg-sidebar px-2 text-sm text-sidebar-foreground sm:px-4 lg:px-6">
        {Object.entries(pages).map(([id, { name }]) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={id === page ? "page" : undefined}
            className="rounded-md px-2 py-1.5 hover:bg-sidebar-accent aria-[current]:bg-sidebar-accent aria-[current]:font-medium"
          >
            {name}
          </a>
        ))}
        <button
          type="button"
          onClick={() => setDark((d) => !d)}
          className="ml-auto cursor-pointer rounded-md px-2 py-1.5 hover:bg-sidebar-accent"
        >
          {dark ? "Light mode" : "Dark mode"}
        </button>
      </nav>
      <Page />
    </>
  )
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Playground />
  </React.StrictMode>,
)
