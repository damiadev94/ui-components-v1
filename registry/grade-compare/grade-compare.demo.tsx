import { GradeCompare } from "./grade-compare"

// Served from this repository. The playground swaps it for the local files.
const MEDIA = "https://cdn.jsdelivr.net/gh/damiadev94/ui-components-v1@main/public/media"

// Read by 21st.dev to build the live controls panel. Keep plain literals here.
const settings = {
  beforeLabel: "Log",
  afterLabel: "Final grade",
  defaultPosition: 50,
  intro: true,
  introDuration: 1400,
  showControls: true,
  frameRadius: 6,
}

export default function Demo(props: Partial<typeof settings>) {
  const { beforeLabel, afterLabel, ...compare } = { ...settings, ...props }

  return (
    <section className="flex min-h-svh w-full items-center bg-background p-4 text-foreground sm:p-6 lg:p-8">
      {/* Narrower on short windows, so the whole picture stays in view. */}
      <div className="mx-auto flex w-full max-w-[max(20rem,min(80rem,calc((100svh-15rem)*16/9)))] flex-col gap-6">
        <div className="grid gap-3 md:grid-cols-2 md:items-end md:gap-12">
          <h2 className="text-3xl leading-tight font-semibold tracking-[-0.02em] text-balance sm:text-4xl">
            The same shot, before and after the grade
          </h2>
          <p className="max-w-[46ch] text-base leading-relaxed text-pretty text-muted-foreground md:justify-self-end">
            Drag across the picture to see what color work adds. Pause on any
            frame to look closer.
          </p>
        </div>
        <GradeCompare
          {...compare}
          before={{
            src: `${MEDIA}/grade-before.mp4`,
            poster: `${MEDIA}/grade-before.jpg`,
            label: beforeLabel,
          }}
          after={{
            src: `${MEDIA}/grade-after.mp4`,
            poster: `${MEDIA}/grade-after.jpg`,
            label: afterLabel,
          }}
        />
      </div>
    </section>
  )
}
