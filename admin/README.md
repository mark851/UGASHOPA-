# UGASHOPA Admin Console (Standalone Vercel Deployment)

This `admin` folder is a completely standalone React + Vite + Vercel Serverless application for the **UGASHOPA Admin Console**. Both the Admin Panel and Customer Website share the exact same **Cloudinary** account so uploaded images, banners, products, vouchers, and settings stay synced live across both separate Vercel deployments — with zero Firebase Storage access.

## Deploy Both Apps to Vercel

1. **Customer Website Vercel Project**
   - Root Directory: `/` (repository root)
   - Framework Preset: **Vite**
   - Output Directory: `dist`

2. **Admin Console Vercel Project**
   - Root Directory: `admin`
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`

3. **Add the SAME Cloudinary Environment Variables to BOTH Vercel Projects**
   In each Vercel project → **Settings → Environment Variables**:
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
   - `CLOUDINARY_FOLDER` (optional, default: `ugashopa`)

   *(Optional)* If you ever call API endpoints cross-origin between the two domains, add `ALLOWED_ORIGINS=https://your-storefront.vercel.app,https://your-admin.vercel.app`.

4. **Authorized Domain for Admin Sign-In**
   Add your live Vercel Admin domain (e.g. `your-admin.vercel.app`) to **Firebase Console → Authentication → Settings → Authorized domains** so Google Admin Sign-In works on your live domain.
