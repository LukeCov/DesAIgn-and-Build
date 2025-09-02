# DesAIgn and Build — MVP (Next.js + Vercel)

This is a ready-to-deploy MVP of **DesAIgn and Build**:
- Upload a sketch/photo
- Basic AI clean-up (in-browser thresholding; optional OpenCV.js)
- Select scale (1:20, 1:50, 1:100, 1:200)
- Export to **A3 PDF** with title block (using pdf-lib)
- Minimal Scandinavian black styling
- Ready for deployment on **Vercel**

## Quick Deploy (Vercel)
1. Create a new GitHub repo, e.g. `desaign-and-build`.
2. Upload all files from this folder to the repo.
3. Go to https://vercel.com → **New Project** → Import your repo → **Deploy**.
4. Done! Your app will be live at `https://<project>.vercel.app`.

## Local Development
```bash
npm install
npm run dev
```

Open http://localhost:3000

## Build & Start
```bash
npm run build
npm start
```

## Notes on AI
- This MVP includes **basic thresholding** to clean lines (client-side).
- TensorFlow.js is included for future enhancements.
- For production-quality sketch parsing (walls/doors/labels), add a Python backend (FastAPI) later.

## Files
- `pages/index.js` — main UI (upload → trace/preview → export)
- `public/logo.png` — logo
- `components/SketchDesigner.js` — modularized designer component (used by index)
- `vercel.json` — Vercel config

© 2025 DesAIgn and Build
