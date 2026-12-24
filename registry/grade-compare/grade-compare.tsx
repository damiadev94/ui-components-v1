"use client"

import * as React from "react"

export interface GradeCompareClip {
  src: string
  /** Name shown on the picture, such as "Log" or "Final grade". */
  label: string
  /** Shown while the clip loads, and instead of autoplay with reduced motion. */
  poster?: string
}

export interface GradeCompareLabels {
  play: string
  pause: string
  seek: string
  divider: string
}

export interface GradeCompareProps {
  /** Left of the divider. */
  before: GradeCompareClip
  /** Right of the divider. Same length and frame rate as `before`. */
  after: GradeCompareClip
  /** Where the divider rests, from 0 to 100. */
  defaultPosition?: number
  /** Start on the full `before` clip and sweep to the resting position. */
  intro?: boolean
  /** Sweep time in milliseconds. */
  introDuration?: number
  /** Show the play button, the scrubber and the time under the picture. */
  showControls?: boolean
  /** Any CSS aspect ratio. */
  aspectRatio?: string
  /** Corner radius of the picture, in pixels. */
  frameRadius?: number
  /** Override to translate the control names read by screen readers. */
  labels?: Partial<GradeCompareLabels>
  onPositionChange?: (position: number) => void
  className?: string
}

const defaultLabels: GradeCompareLabels = {
  play: "Play",
  pause: "Pause",
  seek: "Seek",
  divider: "Comparison divider",
}

/** Past this many seconds apart, jump. Under it, catch up by changing speed. */
const MAX_DRIFT = 0.3
const MIN_DRIFT = 0.015
/** How long one clip may starve before the other one waits for it. */
const STALL_MS = 200
/** Pixels a finger travels before it counts as a drag. */
const TOUCH_SLOP = 6

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect

const cx = (...classes: (string | false | undefined)[]) =>
  classes.filter(Boolean).join(" ")

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

function formatTime(seconds: number) {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Keeps `follower` on the same frame as `leader`, also across the loop point. */
function correctDrift(leader: HTMLVideoElement, follower: HTMLVideoElement) {
  if (leader.seeking || follower.seeking) return
  const length = leader.duration
  let drift = leader.currentTime - follower.currentTime
  if (Number.isFinite(length) && Math.abs(drift) > length / 2) {
    drift -= Math.sign(drift) * length
  }
  if (Math.abs(drift) > MAX_DRIFT) {
    follower.currentTime = leader.currentTime
    follower.playbackRate = 1
  } else {
    follower.playbackRate =
      Math.abs(drift) > MIN_DRIFT ? 1 + clamp(drift * 2, -0.25, 0.25) : 1
  }
}

export function GradeCompare({
  before,
  after,
  defaultPosition = 50,
  intro = true,
  introDuration = 1400,
  showControls = true,
  aspectRatio = "16 / 9",
  frameRadius = 6,
  labels,
  onPositionChange,
  className,
}: GradeCompareProps) {
  const text = { ...defaultLabels, ...labels }
  const rest = clamp(defaultPosition, 0, 100)

  const frameRef = React.useRef<HTMLDivElement>(null)
  const handleRef = React.useRef<HTMLDivElement>(null)
  const beforeRef = React.useRef<HTMLVideoElement>(null)
  const afterRef = React.useRef<HTMLVideoElement>(null)
  const scrubberRef = React.useRef<HTMLInputElement>(null)
  const clockRef = React.useRef<HTMLSpanElement>(null)
  const position = React.useRef(rest)
  const sweep = React.useRef(0)
  const introDone = React.useRef(false)
  const drag = React.useRef<{
    id: number
    offset: number
    x: number
    y: number
    /** False while a touch could still turn out to be a scroll. */
    active: boolean
  } | null>(null)

  const [playing, setPlaying] = React.useState(false)
  const [inView, setInView] = React.useState(false)
  const [duration, setDuration] = React.useState(0)

  /* ---------- Divider ---------- */

  // Written straight to the DOM, so dragging does not re-render the videos.
  const paint = React.useCallback(
    (next: number) => {
      position.current = next
      frameRef.current?.style.setProperty("--split", `${next}%`)
      const handle = handleRef.current
      handle?.setAttribute("aria-valuenow", String(Math.round(next)))
      handle?.setAttribute(
        "aria-valuetext",
        `${before.label} ${Math.round(next)}%, ${after.label} ${100 - Math.round(next)}%`,
      )
    },
    [before.label, after.label],
  )

  const stopIntro = React.useCallback(() => {
    introDone.current = true
    cancelAnimationFrame(sweep.current)
  }, [])

  function moveTo(next: number) {
    stopIntro()
    paint(clamp(next, 0, 100))
    onPositionChange?.(position.current)
  }

  useIsomorphicLayoutEffect(() => {
    introDone.current = !intro || prefersReducedMotion()
    paint(introDone.current ? rest : 100)
  }, [intro, rest])

  // A new label must not move the divider, only its description.
  useIsomorphicLayoutEffect(() => paint(position.current), [paint])

  React.useEffect(() => {
    if (!inView || introDone.current) return
    let start = 0
    const step = (now: number) => {
      start ||= now
      const t = clamp((now - start) / Math.max(introDuration, 1), 0, 1)
      const eased = t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2
      paint(100 + (rest - 100) * eased)
      if (t < 1) sweep.current = requestAnimationFrame(step)
      else introDone.current = true
    }
    sweep.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(sweep.current)
  }, [inView, intro, introDuration, rest, paint])

  function pointerPosition(event: React.PointerEvent) {
    const box = event.currentTarget.getBoundingClientRect()
    return ((event.clientX - (drag.current?.offset ?? 0) - box.left) / box.width) * 100
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || drag.current) return
    stopIntro()
    const handle = handleRef.current
    const grip = handle?.getBoundingClientRect()
    const onHandle = !!grip && !!handle?.contains(event.target as Node)
    drag.current = {
      id: event.pointerId,
      // Grabbing the handle off centre must not make it jump.
      offset: onHandle ? event.clientX - (grip.left + grip.width / 2) : 0,
      x: event.clientX,
      y: event.clientY,
      active: event.pointerType !== "touch",
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    handle?.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
    if (drag.current.active && !onHandle) moveTo(pointerPosition(event))
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (current?.id !== event.pointerId) return
    if (!current.active) {
      const dx = Math.abs(event.clientX - current.x)
      const dy = Math.abs(event.clientY - current.y)
      if (dx < TOUCH_SLOP || dx < dy) return
      current.active = true
    }
    moveTo(pointerPosition(event))
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (current?.id !== event.pointerId) return
    const travel = Math.hypot(event.clientX - current.x, event.clientY - current.y)
    // A tap moves the divider to the finger.
    if (!current.active && travel < TOUCH_SLOP) moveTo(pointerPosition(event))
    drag.current = null
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const step = event.shiftKey ? 10 : 2
    const next = {
      ArrowLeft: position.current - step,
      ArrowDown: position.current - step,
      ArrowRight: position.current + step,
      ArrowUp: position.current + step,
      PageDown: position.current - 10,
      PageUp: position.current + 10,
      Home: 0,
      End: 100,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    moveTo(next)
  }

  /* ---------- Playback ---------- */

  React.useEffect(() => {
    setPlaying(!prefersReducedMotion())
    const frame = frameRef.current
    if (!frame) return
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.25 },
    )
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  const paintClock = React.useCallback(() => {
    const leader = afterRef.current
    const scrubber = scrubberRef.current
    if (!leader || !scrubber) return
    const clock = formatTime(leader.currentTime)
    scrubber.value = String(leader.currentTime)
    scrubber.style.setProperty(
      "--done",
      `${leader.duration ? (leader.currentTime / leader.duration) * 100 : 0}%`,
    )
    if (clockRef.current && clockRef.current.textContent !== clock) {
      clockRef.current.textContent = clock
      scrubber.setAttribute(
        "aria-valuetext",
        `${clock} / ${formatTime(leader.duration)}`,
      )
    }
  }, [])

  // `after` leads and `before` follows. Both wait when either one runs dry.
  React.useEffect(() => {
    const leader = afterRef.current
    const follower = beforeRef.current
    if (!leader || !follower || !playing || !inView) return

    let id = 0
    let live = true
    let starvedSince = 0
    const start = (video: HTMLVideoElement) => {
      if (!video.paused) return
      video.play().catch((error: DOMException) => {
        // Autoplay can be blocked (low power mode). The play button stays.
        if (live && error.name === "NotAllowedError") setPlaying(false)
      })
    }
    const tick = (now: number) => {
      const ready = [leader, follower].map(
        (v) => v.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA,
      )
      if (ready[0] && ready[1]) {
        starvedSince = 0
        start(leader)
        start(follower)
        correctDrift(leader, follower)
      } else {
        starvedSince ||= now
        if (now - starvedSince > STALL_MS) {
          if (ready[0]) leader.pause()
          if (ready[1]) follower.pause()
        }
      }
      paintClock()
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)

    return () => {
      live = false
      cancelAnimationFrame(id)
      leader.pause()
      follower.pause()
      follower.playbackRate = 1
      // Stop on the same frame, which is when people look closest.
      follower.currentTime = leader.currentTime
    }
  }, [playing, inView, before.src, after.src, paintClock])

  function seek(time: number) {
    for (const video of [afterRef.current, beforeRef.current]) {
      if (video) video.currentTime = time
    }
    paintClock()
  }

  const videoProps = {
    muted: true,
    loop: true,
    playsInline: true,
    preload: "auto",
    "aria-hidden": true,
    tabIndex: -1,
    draggable: false,
    className: "absolute inset-0 size-full object-cover",
  } as const

  const tag =
    "absolute top-3 max-w-[calc(50%-1.5rem)] truncate rounded-md bg-background/80 px-2.5 py-1.5 text-sm font-medium text-foreground sm:top-4"

  return (
    <div
      data-slot="grade-compare"
      className={cx("flex w-full flex-col gap-2 text-foreground", className)}
    >
      <div
        ref={frameRef}
        data-slot="grade-compare-frame"
        // Without this, the press would take focus away from the handle again.
        onMouseDown={(event) => event.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => (drag.current = null)}
        className="relative w-full cursor-ew-resize touch-pan-y overflow-hidden bg-muted select-none"
        style={
          {
            aspectRatio,
            borderRadius: frameRadius,
            "--split": `${rest}%`,
          } as React.CSSProperties
        }
      >
        <video
          {...videoProps}
          ref={afterRef}
          src={after.src}
          poster={after.poster}
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
          onDurationChange={(event) => setDuration(event.currentTarget.duration)}
          onSeeked={paintClock}
        />
        <span className={cx(tag, "right-3 sm:right-4")}>{after.label}</span>

        {/* The label sits inside the clipped layer, so the divider wipes it too. */}
        <div
          className="absolute inset-0 bg-muted"
          style={{ clipPath: "inset(0 calc(100% - var(--split)) 0 0)" }}
        >
          <video
            {...videoProps}
            ref={beforeRef}
            src={before.src}
            poster={before.poster}
          />
          <span className={cx(tag, "left-3 sm:left-4")}>{before.label}</span>
        </div>

        <div
          aria-hidden="true"
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-primary"
          style={{ left: "var(--split)" }}
        />
        <div
          ref={handleRef}
          role="slider"
          tabIndex={0}
          aria-label={text.divider}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(rest)}
          data-slot="grade-compare-handle"
          onKeyDown={handleKeyDown}
          className="absolute top-1/2 grid size-11 -translate-1/2 place-items-center rounded-md bg-primary text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          // Stays whole inside the picture when the divider reaches an edge.
          style={{ left: "clamp(1.625rem, var(--split), calc(100% - 1.625rem))" }}
        >
          <HandleIcon />
        </div>
      </div>

      {showControls && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={playing ? text.pause : text.play}
            onClick={() => setPlaying((on) => !on)}
            className="-ml-3.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-md transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
          <div className="relative flex h-11 min-w-0 flex-1 items-center">
            <input
              ref={scrubberRef}
              type="range"
              min={0}
              max={duration || 1}
              step="any"
              defaultValue={0}
              aria-label={text.seek}
              onInput={(event) => seek(Number(event.currentTarget.value))}
              className="absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-sm bg-transparent bg-[linear-gradient(to_right,var(--foreground)_var(--done,0%),var(--border)_var(--done,0%))] bg-size-[100%_4px] bg-center bg-no-repeat focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-foreground [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-foreground"
            />
          </div>
          <p className="shrink-0 pl-2 text-sm tabular-nums">
            <span ref={clockRef}>0:00</span>
            <span className="text-muted-foreground"> / {formatTime(duration)}</span>
          </p>
        </div>
      )}
    </div>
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

const HandleIcon = () => (
  <svg {...iconProps} width={20} height={20}>
    <path d="M6 3.9v8.2a.5.5 0 0 1-.83.37L.9 8.37a.5.5 0 0 1 0-.74l4.27-4.1A.5.5 0 0 1 6 3.9ZM10 3.9v8.2a.5.5 0 0 0 .83.37l4.27-4.1a.5.5 0 0 0 0-.74l-4.27-4.1A.5.5 0 0 0 10 3.9Z" />
  </svg>
)
