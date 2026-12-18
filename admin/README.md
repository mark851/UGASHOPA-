# Dorah Fashions Admin Console (Vercel Deployment)

This `admin` folder is a completely standalone React + Vite + Firebase application for **Dorah Fashions Admin Console**.

## Deploy to Vercel
1. Create a new Vercel project from this repository (or upload the `admin` folder directly).
2. Set **Root Directory** to `admin` (if deploying from the repository).
3. Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`.
4. After deploying, add your new Vercel admin domain (e.g. `your-admin.vercel.app`) to **Firebase Console → Authentication → Settings → Authorized domains** so Google Admin Sign-In works on your live domain.
