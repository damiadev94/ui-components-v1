"use client"

import * as React from "react"

export interface ReelChapter {
  /** Start time in seconds. */
  time: number
  title: string
}

export interface ReelHeroLabels {
  play: string
  pause: string
  mute: string
  unmute: string
  close: string
  seek: string
  playPreview: string
  pausePreview: string
}

export interface ReelHeroProps {
  title: React.ReactNode
  description?: React.ReactNode
  /** Buttons or links shown under the description. */
  actions?: React.ReactNode
  /** Full reel. It plays with sound once the frame expands. */
  src: string
  /** Short, light, silent cut for the inline loop. Defaults to `src`. */
  loopSrc?: string
  /** Shown while video loads, and instead of the loop with reduced motion. */
  poster?: string
  /** Projects in the reel. Each one opens the reel at its start time. */
  chapters?: ReelChapter[]
  captions?: { src: string; srcLang: string; label: string }
  playLabel?: string
  /** Expand and collapse time in milliseconds. */
  expandDuration?: number
  /** Corner radius of the inline frame, in pixels. */
  frameRadius?: number
  /** Let the play label trail the mouse across the frame. */
  followPointer?: boolean
  /** Override to translate the control names read by screen readers. */
  labels?: Partial<ReelHeroLabels>
  onOpenChange?: (open: boolean) => void
  className?: string
}

const defaultLabels: ReelHeroLabels = {
  play: "Play",
  pause: "Pause",
  mute: "Mute",
  unmute: "Unmute",
  close: "Close reel",
  seek: "Seek",
  playPreview: "Play background video",
  pausePreview: "Pause background video",
}

const EASING = "cubic-bezier(0.7, 0, 0.15, 1)"
const IDLE_MS = 2500
const SEEK_STEP = 5

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect

const cx = (...classes: (string | false | undefined)[]) =>
  classes.filter(Boolean).join(" ")

function formatTime(seconds: number) {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * Keyframe that makes the full-size stage look exactly like the inline frame.
 * It scales uniformly and clips the rest, so the picture never stretches.
 */
function frameKeyframe(stage: DOMRect, frame: DOMRect, radius: number): Keyframe {
  const scale = Math.max(frame.width / stage.width, frame.height / stage.height)
  const x = frame.left + frame.width / 2 - (stage.left + stage.width / 2)
  const y = frame.top + frame.height / 2 - (stage.top + stage.height / 2)
  const insetX = (stage.width - frame.width / scale) / 2
  const insetY = (stage.height - frame.height / scale) / 2
  return {
    transform: `translate(${x}px, ${y}px) scale(${scale})`,
    clipPath: `inset(${insetY}px ${insetX}px round ${radius / scale}px)`,
  }
}

const fullKeyframe: Keyframe = {
  transform: "translate(0px, 0px) scale(1)",
  clipPath: "inset(0px 0px round 0px)",
}

export function ReelHero({
  title,
  description,
  actions,
  src,
  loopSrc = src,
  poster,
  chapters = [],
  captions,
  playLabel = "Play reel",
  expandDuration = 700,
  frameRadius = 6,
  followPointer = true,
  labels,
  onOpenChange,
  className,
}: ReelHeroProps) {
  const text = { ...defaultLabels, ...labels }

  const frameRef = React.useRef<HTMLDivElement>(null)
  const pillRef = React.useRef<HTMLSpanElement>(null)
  const loopRef = React.useRef<HTMLVideoElement>(null)
  const dialogRef = React.useRef<HTMLDialogElement>(null)
  const backdropRef = React.useRef<HTMLDivElement>(null)
  const stageRef = React.useRef<HTMLDivElement>(null)
  const controlsRef = React.useRef<HTMLDivElement>(null)
  const freezeRef = React.useRef<HTMLCanvasElement>(null)
  const reelRef = React.useRef<HTMLVideoElement>(null)
  const playRef = React.useRef<HTMLButtonElement>(null)
  const scrubberRef = React.useRef<HTMLInputElement>(null)
  const trackRef = React.useRef<HTMLDivElement>(null)
  const clockRef = React.useRef<HTMLSpanElement>(null)
  const closingRef = React.useRef(false)
  const idleTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const unlockScroll = React.useRef<(() => void) | undefined>(undefined)

  const [open, setOpen] = React.useState(false)
  const [playing, setPlaying] = React.useState(false)
  const [muted, setMuted] = React.useState(false)
  const [idle, setIdle] = React.useState(false)
  const [duration, setDuration] = React.useState(0)
  const [chapter, setChapter] = React.useState(-1)
  const [previewOn, setPreviewOn] = React.useState(false)
  const [inView, setInView] = React.useState(false)

  const segments = React.useMemo(() => {
    const sorted = [...chapters].sort((a, b) => a.time - b.time)
    const starts = sorted.map((c) => c.time)
    if (starts[0] !== 0) starts.unshift(0)
    return starts.map((start, i) => ({
      start,
      end: Math.max(starts[i + 1] ?? duration, start),
    }))
  }, [chapters, duration])

  /* ---------- Inline loop ---------- */

  React.useEffect(() => {
    setPreviewOn(!prefersReducedMotion())
    const frame = frameRef.current
    if (!frame) return
    const observer = new IntersectionObserver(([entry]) =>
      setInView(entry.isIntersecting),
    )
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  React.useEffect(() => {
    const loop = loopRef.current
    if (!loop) return
    if (previewOn && inView && !open) {
      loop.play().catch(() => {
        // Autoplay can be blocked (low power mode). The poster stays visible.
      })
    } else {
      loop.pause()
    }
  }, [previewOn, inView, open, loopSrc])

  function trailPointer(event: React.PointerEvent) {
    const pill = pillRef.current
    const frame = frameRef.current
    if (!followPointer || event.pointerType !== "mouse" || !pill || !frame) return
    const box = frame.getBoundingClientRect()
    const restX = box.left + pill.offsetLeft + pill.offsetWidth / 2
    const restY = box.top + pill.offsetTop + pill.offsetHeight / 2
    pill.style.transform = `translate(${event.clientX - restX}px, ${event.clientY - restY}px)`
  }

  function restPointer() {
    if (pillRef.current) pillRef.current.style.transform = ""
  }

  /* ---------- Expand and collapse ---------- */

  const wake = React.useCallback(() => {
    setIdle(false)
    clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => setIdle(true), IDLE_MS)
  }, [])

  function lockScroll() {
    const root = document.documentElement
    const { overflow, paddingRight } = root.style
    const scrollbar = window.innerWidth - root.clientWidth
    root.style.overflow = "hidden"
    if (scrollbar > 0) root.style.paddingRight = `${scrollbar}px`
    unlockScroll.current = () => {
      root.style.overflow = overflow
      root.style.paddingRight = paddingRight
      unlockScroll.current = undefined
    }
  }

  /** Copies the loop's current picture over the reel to hide the source swap. */
  function freezeLoopFrame() {
    const loop = loopRef.current
    const canvas = freezeRef.current
    if (!canvas) return
    const ready = !!loop && loop.readyState >= 2 && loop.videoWidth > 0
    canvas.hidden = !ready
    if (!ready) return
    canvas.width = loop.videoWidth
    canvas.height = loop.videoHeight
    canvas.getContext("2d")?.drawImage(loop, 0, 0)
    canvas.style.opacity = "1"
  }

  function openReel(startAt = 0) {
    const dialog = dialogRef.current
    const reel = reelRef.current
    const stage = stageRef.current
    const frame = frameRef.current
    if (!dialog || !reel || !stage || !frame || dialog.open) return

    closingRef.current = false
    loopRef.current?.pause()
    freezeLoopFrame()
    lockScroll()
    dialog.showModal()
    playRef.current?.focus()

    // Called straight from the click, so browsers allow sound.
    reel.currentTime = startAt
    reel.play().catch(() => setPlaying(false))

    const reduced = prefersReducedMotion()
    const timing: KeyframeAnimationOptions = {
      duration: reduced ? 150 : expandDuration,
      easing: reduced ? "linear" : EASING,
      fill: "backwards",
    }
    backdropRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], timing)
    controlsRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 200,
      delay: reduced ? 0 : expandDuration * 0.7,
      fill: "backwards",
    })
    stage.animate(
      reduced
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            frameKeyframe(
              stage.getBoundingClientRect(),
              frame.getBoundingClientRect(),
              frameRadius,
            ),
            fullKeyframe,
          ],
      timing,
    )

    setOpen(true)
    wake()
    onOpenChange?.(true)
  }

  async function closeReel() {
    const dialog = dialogRef.current
    const stage = stageRef.current
    const frame = frameRef.current
    if (!dialog?.open || !stage || !frame || closingRef.current) return

    closingRef.current = true
    reelRef.current?.pause()
    setIdle(true)
    if (freezeRef.current) freezeRef.current.style.opacity = "1"

    const reduced = prefersReducedMotion()
    const timing: KeyframeAnimationOptions = {
      duration: reduced ? 150 : expandDuration * 0.8,
      easing: reduced ? "linear" : EASING,
      fill: "forwards",
    }
    const animations = [
      backdropRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], timing),
      stage.animate(
        reduced
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [
              fullKeyframe,
              frameKeyframe(
                stage.getBoundingClientRect(),
                frame.getBoundingClientRect(),
                frameRadius,
              ),
            ],
        timing,
      ),
    ]
    // A cancelled animation rejects. The dialog has to close either way.
    await Promise.allSettled(animations.map((a) => a?.finished))
    dialog.close()
    animations.forEach((a) => a?.cancel())
  }

  /** Runs on every close, including the ones the browser forces. */
  function handleClosed() {
    reelRef.current?.pause()
    clearTimeout(idleTimer.current)
    unlockScroll.current?.()
    closingRef.current = false
    setOpen(false)
    setIdle(false)
    onOpenChange?.(false)
  }

  React.useEffect(
    () => () => {
      clearTimeout(idleTimer.current)
      unlockScroll.current?.()
    },
    [],
  )

  /* ---------- Playback ---------- */

  const paintProgress = React.useCallback(() => {
    const reel = reelRef.current
    if (!reel) return
    const now = reel.currentTime
    const clock = formatTime(now)
    const scrubber = scrubberRef.current
    if (scrubber) {
      scrubber.value = String(now)
      if (clockRef.current?.textContent !== clock) {
        scrubber.setAttribute(
          "aria-valuetext",
          `${clock} / ${formatTime(reel.duration)}`,
        )
      }
    }
    if (clockRef.current && clockRef.current.textContent !== clock) {
      clockRef.current.textContent = clock
    }
    segments.forEach(({ start, end }, i) => {
      const fill = trackRef.current?.children[i]?.firstElementChild as HTMLElement | null
      const done = end > start ? (now - start) / (end - start) : 0
      if (fill) fill.style.transform = `scaleX(${Math.min(1, Math.max(0, done))})`
    })
    let current = -1
    let latest = -1
    chapters.forEach((c, i) => {
      if (c.time <= now + 0.05 && c.time > latest) {
        current = i
        latest = c.time
      }
    })
    setChapter(current)
  }, [chapters, segments])

  // Painted per frame through refs so the player does not re-render 60x a second.
  useIsomorphicLayoutEffect(() => {
    if (!open) return
    let id = 0
    const tick = () => {
      paintProgress()
      id = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(id)
  }, [open, paintProgress])

  function togglePlay() {
    const reel = reelRef.current
    if (!reel) return
    if (reel.paused) reel.play().catch(() => setPlaying(false))
    else reel.pause()
  }

  function toggleMute() {
    if (reelRef.current) reelRef.current.muted = !reelRef.current.muted
  }

  function seekBy(seconds: number) {
    const reel = reelRef.current
    if (!reel || !Number.isFinite(reel.duration)) return
    reel.currentTime = Math.min(reel.duration, Math.max(0, reel.currentTime + seconds))
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    wake()
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const onButton = (event.target as HTMLElement).closest("button")
    const key = event.key.toLowerCase()
    if (key === "k" || (key === " " && !onButton)) togglePlay()
    else if (key === "m") toggleMute()
    else if (key === "arrowleft") seekBy(-SEEK_STEP)
    else if (key === "arrowright") seekBy(SEEK_STEP)
    else return
    event.preventDefault()
  }

  const controlsHidden = idle && (playing || closingRef.current)
  const iconButton =
    "grid size-11 shrink-0 place-items-center rounded-md text-foreground transition-colors hover:bg-foreground/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

  return (
    <section
      data-slot="reel-hero"
      className={cx(
        "flex min-h-svh w-full flex-col gap-8 bg-background p-4 text-foreground sm:p-6 lg:gap-10 lg:p-8",
        className,
      )}
    >
      <div className="grid gap-6 pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-end lg:gap-16 lg:pt-10">
        <h1 className="max-w-[18ch] text-[clamp(2.25rem,5.2vw,5rem)] leading-[1.02] font-semibold tracking-[-0.03em] text-balance">
          {title}
        </h1>
        {(description || actions) && (
          <div className="flex flex-col items-start gap-5">
            {description && (
              <p className="max-w-[46ch] text-base leading-relaxed text-pretty text-muted-foreground">
                {description}
              </p>
            )}
            {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
          </div>
        )}
      </div>

      <div className="flex min-h-72 flex-1 flex-col gap-4">
        <div
          ref={frameRef}
          data-slot="reel-hero-frame"
          onPointerMove={trailPointer}
          onPointerLeave={restPointer}
          className="group relative min-h-72 flex-1 overflow-hidden bg-muted"
          style={{ borderRadius: frameRadius }}
        >
          <video
            ref={loopRef}
            src={loopSrc}
            poster={poster}
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
            tabIndex={-1}
            className="absolute inset-0 size-full object-cover"
          />
          <button
            type="button"
            id="reel-hero-play"
            data-slot="reel-hero-play"
            onClick={() => openReel()}
            className="absolute inset-0 size-full cursor-pointer rounded-[inherit] focus-visible:outline-3 focus-visible:-outline-offset-6 focus-visible:outline-ring"
          >
            <span
              ref={pillRef}
              className="absolute bottom-4 left-4 flex items-center gap-2.5 rounded-md bg-primary py-3 pr-4 pl-3.5 text-sm font-medium text-primary-foreground transition-transform duration-300 ease-out will-change-transform motion-reduce:transition-none"
            >
              <PlayIcon />
              {playLabel}
              {duration > 0 && (
                <span className="tabular-nums">{formatTime(duration)}</span>
              )}
            </span>
          </button>
          <button
            type="button"
            aria-label={previewOn ? text.pausePreview : text.playPreview}
            onClick={() => setPreviewOn((on) => !on)}
            onPointerEnter={restPointer}
            onPointerMove={(event) => event.stopPropagation()}
            className="absolute right-4 bottom-4 grid size-11 place-items-center rounded-md bg-background/80 text-foreground transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {previewOn ? <PauseIcon /> : <PlayIcon />}
          </button>
        </div>

        {chapters.length > 0 && (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
            {chapters.map((c) => (
              <li key={`${c.time}-${c.title}`} className="min-w-0">
                <button
                  type="button"
                  data-slot="reel-hero-chapter"
                  aria-label={`${playLabel}: ${c.title}, ${formatTime(c.time)}`}
                  onClick={() => openReel(c.time)}
                  className="group/chapter flex min-h-11 w-full cursor-pointer items-baseline justify-between gap-3 border-t border-border pt-3 text-left text-sm transition-colors hover:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="truncate font-medium">{c.title}</span>
                  <span className="text-muted-foreground tabular-nums transition-colors group-hover/chapter:text-foreground">
                    {formatTime(c.time)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* The `dark` class dims the room: the player uses the theme's dark tokens. */}
      <dialog
        ref={dialogRef}
        data-slot="reel-hero-player"
        aria-label={playLabel}
        onCancel={(event) => {
          event.preventDefault()
          void closeReel()
        }}
        onClose={handleClosed}
        onKeyDown={handleKeyDown}
        onPointerMove={wake}
        onPointerDown={wake}
        className={cx(
          "dark fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-transparent p-0 text-foreground backdrop:bg-transparent",
          controlsHidden && "cursor-none",
        )}
      >
        <div ref={backdropRef} className="absolute inset-0 bg-background" />

        <div className="absolute inset-0 grid place-items-center">
          <div
            ref={stageRef}
            className="relative aspect-video w-[min(100vw,177.78dvh)] overflow-hidden bg-background"
          >
            <video
              ref={reelRef}
              src={src}
              poster={poster}
              playsInline
              preload="metadata"
              crossOrigin={captions ? "anonymous" : undefined}
              onClick={togglePlay}
              onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
              onDurationChange={(event) => setDuration(event.currentTarget.duration)}
              onPlay={() => setPlaying(true)}
              onPlaying={() => {
                if (freezeRef.current && !closingRef.current) {
                  freezeRef.current.style.opacity = "0"
                }
              }}
              onPause={() => setPlaying(false)}
              onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
              className="absolute inset-0 size-full object-contain"
            >
              {captions && (
                <track
                  kind="captions"
                  src={captions.src}
                  srcLang={captions.srcLang}
                  label={captions.label}
                  default
                />
              )}
            </video>
            <canvas
              ref={freezeRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-300"
            />
          </div>
        </div>

        <div
          ref={controlsRef}
          className={cx(
            "absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-linear-to-t from-background/90 to-transparent px-3 pt-20 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-opacity duration-300 sm:px-5",
            controlsHidden && "pointer-events-none opacity-0",
          )}
        >
          <div className="relative mx-1 flex h-6 items-center">
            <div ref={trackRef} aria-hidden="true" className="flex h-1 w-full gap-1">
              {segments.map(({ start, end }) => (
                <div
                  key={start}
                  className="min-w-0 overflow-hidden rounded-full bg-foreground/30"
                  style={{ flex: `${end - start || 1} 1 0%` }}
                >
                  <div
                    className="h-full origin-left bg-primary"
                    style={{ transform: "scaleX(0)" }}
                  />
                </div>
              ))}
            </div>
            <input
              ref={scrubberRef}
              type="range"
              min={0}
              max={duration || 1}
              step="any"
              defaultValue={0}
              aria-label={text.seek}
              onInput={(event) => {
                if (reelRef.current) {
                  reelRef.current.currentTime = Number(event.currentTarget.value)
                }
              }}
              className="absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-sm bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-primary [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary"
            />
          </div>

          <div className="flex items-center gap-1">
            <button
              ref={playRef}
              type="button"
              aria-label={playing ? text.pause : text.play}
              onClick={togglePlay}
              className={iconButton}
            >
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <button
              type="button"
              aria-label={muted ? text.unmute : text.mute}
              onClick={toggleMute}
              className={iconButton}
            >
              <SoundIcon muted={muted} />
            </button>
            <p className="min-w-0 truncate px-2 text-sm">
              <span className="tabular-nums">
                <span ref={clockRef}>0:00</span>
                <span className="text-muted-foreground"> / {formatTime(duration)}</span>
              </span>
              {chapters[chapter] && (
                <span className="ml-3 font-medium">{chapters[chapter].title}</span>
              )}
            </p>
            <button
              type="button"
              aria-label={text.close}
              onClick={() => void closeReel()}
              className={cx(iconButton, "ml-auto")}
            >
              <CloseIcon />
            </button>
          </div>
        </div>
      </dialog>
    </section>
  )
}

const iconProps = {
  viewBox: "0 0 16 16",
  width: 16,
  height: 16,
  fill: "currentColor",
  "aria-hidden": true,
} as const

const PlayIcon = () => (
  <svg {...iconProps}>
    <path d="M4 2.2v11.6a.6.6 0 0 0 .92.5l9-5.8a.6.6 0 0 0 0-1l-9-5.8a.6.6 0 0 0-.92.5Z" />
  </svg>
)

const PauseIcon = () => (
  <svg {...iconProps}>
    <rect x="3" y="2" width="3.5" height="12" rx="0.75" />
    <rect x="9.5" y="2" width="3.5" height="12" rx="0.75" />
  </svg>
)

const SoundIcon = ({ muted }: { muted: boolean }) => (
  <svg {...iconProps}>
    <path d="M8 2.4v11.2a.5.5 0 0 1-.84.37L4 11H1.75A.75.75 0 0 1 1 10.25v-4.5A.75.75 0 0 1 1.75 5H4l3.16-2.97A.5.5 0 0 1 8 2.4Z" />
    <path
      d={muted ? "m10.75 6 4 4m0-4-4 4" : "M10.5 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6.4 6.4 0 0 1 0 9"}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
)

const CloseIcon = () => (
  <svg {...iconProps}>
    <path
      d="m3 3 10 10M13 3 3 13"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
  </svg>
)
