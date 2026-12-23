# Smooth Groove

Free, static practice site for metronome work, drum rudiments, bass grooves, tuning, and BPM tools.

Live site: https://jadentrig.github.io/smooth-groove/

## Develop

```bash
npm run build
npm run verify
npm run preview
```

Open http://127.0.0.1:4173/smooth-groove/

## Deploy

GitHub Actions builds `out/` and publishes it with GitHub Pages on pushes to `main`.

Affiliate recommendation boxes stay off until `AFFILIATE_RECOMMENDATIONS_ENABLED` in `src/data/affiliate-config.js` is set to `true` and real affiliate IDs are added.

If Pages is not enabled yet: [Settings → Pages](https://github.com/jadentrig/smooth-groove/settings/pages) → Source: GitHub Actions.
