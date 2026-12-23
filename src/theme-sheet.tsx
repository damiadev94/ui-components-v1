const pairs = [
  ["background", "foreground"],
  ["card", "card-foreground"],
  ["popover", "popover-foreground"],
  ["primary", "primary-foreground"],
  ["secondary", "secondary-foreground"],
  ["muted", "muted-foreground"],
  ["accent", "accent-foreground"],
  ["destructive", "destructive-foreground"],
  ["sidebar", "sidebar-foreground"],
]

const clips = [
  { name: "Interview A", chart: 1, span: 5 },
  { name: "Exterior", chart: 2, span: 3 },
  { name: "Archive", chart: 3, span: 4 },
  { name: "Music", chart: 4, span: 6 },
  { name: "Titles", chart: 5, span: 2 },
]

/** One page with every token in use, to judge a theme at a glance. */
export function ThemeSheet() {
  return (
    <main className="mx-auto grid max-w-6xl gap-10 p-4 py-10 sm:p-6 sm:py-12 lg:grid-cols-[1fr_20rem]">
      <section className="min-w-0">
        <h1 className="mb-6 text-3xl font-semibold tracking-tight">Edit Suite</h1>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {pairs.map(([bg, fg]) => (
            <li
              key={bg}
              className="flex h-28 flex-col justify-between rounded-md border p-3 text-sm"
              style={{ background: `var(--${bg})`, color: `var(--${fg})` }}
            >
              <span className="text-2xl font-semibold">Aa</span>
              {bg}
            </li>
          ))}
        </ul>
        <div className="mt-8 flex gap-1" aria-label="Chart colours">
          {clips.map((clip) => (
            <div
              key={clip.name}
              className="min-w-0 rounded-sm border bg-card"
              style={{ flex: `${clip.span} 1 0%` }}
            >
              <div
                className="h-10 rounded-t-sm"
                style={{ background: `var(--chart-${clip.chart})` }}
              />
              <p className="truncate px-2 py-1.5 text-xs">{clip.name}</p>
            </div>
          ))}
        </div>
      </section>

      <form
        className="flex flex-col gap-4 self-start rounded-lg border bg-card p-5 text-card-foreground"
        onSubmit={(event) => event.preventDefault()}
      >
        <h2 className="text-lg font-semibold">Export settings</h2>
        <label className="grid gap-1.5 text-sm font-medium">
          File name
          <input
            defaultValue="Salt_v04"
            className="h-10 rounded-md border border-input bg-background px-3 font-normal focus-visible:outline-2 focus-visible:outline-ring"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" defaultChecked className="size-4 accent-primary" />
          Include captions
        </label>
        <p className="text-sm text-muted-foreground">
          The last export took 2 minutes and 14 seconds.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="h-10 cursor-pointer rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            Export
          </button>
          <button className="h-10 cursor-pointer rounded-md bg-secondary px-4 text-sm font-medium text-secondary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            Preview
          </button>
          <button className="h-10 cursor-pointer rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            Delete
          </button>
        </div>
      </form>
    </main>
  )
}
