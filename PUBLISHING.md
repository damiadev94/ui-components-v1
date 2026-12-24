# Publicar en 21st.dev

Los comandos se corren desde la raíz del repo, después de mergear a `main`: la demo carga el video desde esa rama.

## Una sola vez

```bash
npm i -g @21st-dev/cli
21st login
```

Para los temas hace falta además una API key de <https://21st.dev/settings/api-keys>. No la guardes en el repo:

```bash
export TWENTYFIRST_TOKEN="tu-api-key"
```

## Reel Hero

```bash
21st publish registry/reel-hero/reel-hero.tsx \
  --description "Hero with a looping video that expands into a full-window player with sound. List your projects as chapters to open the reel at each one. For studios, filmmakers and portfolios." \
  --tags hero,video,portfolio,animation
```

Se abre la revisión en el navegador. Antes de publicar:

- Probá la demo en claro y en oscuro, y los controles del panel.
- Revisá la portada automática. Si no convence, subí `docs/reel-hero.jpg`.

Publicado, queda en tu perfil. Para pedir que lo destaquen en el catálogo:

```bash
21st submit reel-hero
```

## Grade Compare

```bash
21st publish registry/grade-compare/grade-compare.tsx \
  --description "Before and after slider for video. Two clips play in sync while you drag the divider: log against grade, plate against VFX. With scrubber, keyboard and touch support. For colorists, VFX artists and studios." \
  --tags video,comparison,slider,portfolio
```

Revisá la portada igual que con Reel Hero. La alternativa es `docs/grade-compare.jpg`. Para el catálogo:

```bash
21st submit grade-compare
```

## Edit Suite

```bash
21st publish-theme themes/edit-suite/theme.css --name "Edit Suite" --tags neutral,amber
```

## Actualizar un componente

Un push a GitHub no actualiza 21st.dev. Buscá el id con `21st components` y volvé a publicar con la descripción:

```bash
21st publish registry/reel-hero/reel-hero.tsx --component component:<id> --description "..."
```

## Cambiar nombres

| Qué | Dónde |
| --- | --- |
| Nombre del componente | La función exportada `ReelHero` y la carpeta. En 21st.dev también podés usar `--name` y `--slug` |
| Nombre del tema | `--name` al publicar y la carpeta en `themes/` |
| Reel de muestra | `reel.mp4`, `reel-loop.mp4` y `reel-poster.jpg` en `public/media`, más los tiempos de `chapters` en la demo |
| Clip del comparador | `grade-before.mp4`, `grade-after.mp4` y sus `.jpg` en `public/media`. Los dos con la misma duración y cuadros por segundo |
