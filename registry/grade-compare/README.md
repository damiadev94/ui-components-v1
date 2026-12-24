# Grade Compare

A before and after for video. Two clips play in sync and a divider shows one or the other: log against final grade, plate against finished VFX, original against restored.

No dependencies besides React and Tailwind CSS v4.

```tsx
<GradeCompare
  before={{ src: "/log.mp4", poster: "/log.jpg", label: "Log" }}
  after={{ src: "/grade.mp4", poster: "/grade.jpg", label: "Final grade" }}
/>
```

## Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `before` | `{ src, label, poster? }` | required | Left of the divider |
| `after` | `{ src, label, poster? }` | required | Right of the divider |
| `defaultPosition` | `number` | `50` | Where the divider rests, from 0 to 100 |
| `intro` | `boolean` | `true` | Starts on the full `before` clip and sweeps to the resting position |
| `introDuration` | `number` | `1400` | Milliseconds |
| `showControls` | `boolean` | `true` | Play button, scrubber and time |
| `aspectRatio` | `string` | `"16 / 9"` | Any CSS aspect ratio |
| `frameRadius` | `number` | `6` | Pixels |
| `labels` | `Partial<GradeCompareLabels>` | English | Translates the control names |
| `onPositionChange` | `(position: number) => void` | | Runs while someone moves the divider, not during the intro |
| `className` | `string` | | Added to the outer `div` |

If you hide the controls, give visitors another way to pause. Clips that move for more than five seconds need one.

## Prepare the clips

Export both from the same timeline, with the same length, frame rate and size. Audio is always muted. For the web, this keeps them light and quick to scrub:

```bash
ffmpeg -i grade.mov -an -c:v libx264 -crf 23 -preset slow -pix_fmt yuv420p -g 24 -movflags +faststart grade.mp4
```

## Keyboard

With the divider focused:

| Key | Action |
| --- | --- |
| `←` `→` | Move 2% |
| `Shift` + arrow, `Page Up`, `Page Down` | Move 10% |
| `Home` `End` | Go to either edge |

## How it behaves

- **Sync:** `after` leads. `before` speeds up or slows down slightly to match it, and jumps when they are more than 0.3 seconds apart. If one clip has to buffer, the other waits.
- **Touch:** a horizontal drag moves the divider and a vertical one scrolls the page.
- **Off screen:** both clips stop.
- **Reduced motion:** nothing plays by itself and the intro is skipped.
