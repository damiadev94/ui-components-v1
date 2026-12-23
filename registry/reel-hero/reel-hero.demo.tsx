import { ReelHero } from "./reel-hero"

// Served from this repository. The playground swaps it for the local files.
const MEDIA = "https://cdn.jsdelivr.net/gh/damiadev94/ui-components-v1@main/public/media"

// Read by 21st.dev to build the live controls panel. Keep plain literals here.
const settings = {
  title: "Commercials, documentaries and music videos from one small crew",
  description:
    "We write, shoot, cut and grade in the same room, so your film stays one idea from brief to delivery.",
  playLabel: "Play reel",
  expandDuration: 700,
  frameRadius: 6,
  followPointer: true,
  showChapters: true,
}

const chapters = [
  { time: 0, title: "Salt" },
  { time: 5, title: "Night Bus" },
  { time: 10, title: "Long Shadow" },
  { time: 15, title: "Tungsten" },
]

export default function Demo(props: Partial<typeof settings>) {
  const { showChapters, ...hero } = { ...settings, ...props }

  return (
    <ReelHero
      {...hero}
      src={`${MEDIA}/reel.mp4`}
      loopSrc={`${MEDIA}/reel-loop.mp4`}
      poster={`${MEDIA}/reel-poster.jpg`}
      chapters={showChapters ? chapters : []}
      actions={
        <a
          href="#contact"
          className="inline-flex min-h-11 items-center rounded-md border border-border bg-card px-4 text-sm font-medium text-card-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Start a project
        </a>
      }
    />
  )
}
