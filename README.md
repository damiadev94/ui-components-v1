# UI components

React components and themes for video-first websites. Built with Tailwind CSS v4 and shadcn theme tokens.

![Reel Hero](docs/reel-hero.jpg)

| Piece | Type | What it does |
| --- | --- | --- |
| [Reel Hero](registry/reel-hero) | Component | A looping video that expands into a full-window player with sound |
| [Grade Compare](registry/grade-compare) | Component | A before and after with two synced videos and a draggable divider |
| [Edit Suite](themes/edit-suite/theme.css) | Theme | Neutral greys and one amber accent, light and dark |

## Use a piece

Copy the component file into `components/ui`, or paste the theme's `:root` and `.dark` blocks into your global CSS. Components need React 18 or later, Tailwind CSS v4 and the [shadcn theme tokens](https://ui.shadcn.com/docs/theming).

## Run the playground

```bash
npm install
npm run dev
```

## Add a piece

1. Create `registry/<name>/<name>.tsx` and `registry/<name>/<name>.demo.tsx`.
2. Add it to `pages` in `src/main.tsx`.
3. Follow [PUBLISHING.md](PUBLISHING.md) (in Spanish) to publish it on 21st.dev.

## License

[MIT](LICENSE). The sample videos in `public/media` were generated with code for this repository and have the same license.
