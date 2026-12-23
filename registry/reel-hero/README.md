# Reel Hero

A hero with a silent looping video. Click it and the frame grows into a full-window player, with sound and from the start. List your projects as chapters and each one opens the reel at its own scene.

No dependencies besides React and Tailwind CSS v4.

```tsx
<ReelHero
  title="Commercials, documentaries and music videos from one small crew"
  description="We write, shoot, cut and grade in the same room."
  src="/reel.mp4"
  loopSrc="/reel-loop.mp4"
  poster="/reel-poster.jpg"
  chapters={[
    { time: 0, title: "Salt" },
    { time: 5, title: "Night Bus" },
  ]}
/>
```

## Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | `ReactNode` | required | Rendered in an `h1` |
| `description` | `ReactNode` | | |
| `actions` | `ReactNode` | | Buttons or links under the description |
| `src` | `string` | required | Full reel, 16:9, with sound |
| `loopSrc` | `string` | `src` | Short silent cut. Keep it under 2 MB |
| `poster` | `string` | | Shown while loading and with reduced motion |
| `chapters` | `{ time, title }[]` | `[]` | `time` in seconds |
| `captions` | `{ src, srcLang, label }` | | WebVTT file. From another domain, the video and the file both need CORS headers |
| `playLabel` | `string` | `"Play reel"` | |
| `expandDuration` | `number` | `700` | Milliseconds |
| `frameRadius` | `number` | `6` | Pixels |
| `followPointer` | `boolean` | `true` | The play label trails the mouse |
| `labels` | `Partial<ReelHeroLabels>` | English | Translates the control names |
| `onOpenChange` | `(open: boolean) => void` | | |
| `className` | `string` | | Added to the `section` |

## Keyboard

| Key | Action |
| --- | --- |
| `Space` or `K` | Play or pause |
| `←` `→` | Back or forward 5 seconds |
| `M` | Mute |
| `Esc` | Close |

## Accessibility

- The player is a native modal `dialog`: focus stays inside and returns to the button that opened it.
- With `prefers-reduced-motion`, the loop does not start by itself and the player fades in instead of growing.
- The loop has its own pause button and stops when it leaves the screen.
