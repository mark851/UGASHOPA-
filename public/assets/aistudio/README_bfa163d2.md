# DORAH FASHIONS Website

A responsive browser-first storefront built with Vite. It is not an Android application.

## Deploy to Vercel
1. Upload this folder to a GitHub repository.
2. In Vercel choose **Add New → Project** and import the repository.
3. Framework preset: **Vite**.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Click Deploy.

No Android emulator, Android Studio, Gradle or APK is required.

## Run locally
`npm install` then `npm run dev`.

## Current storefront functions
- Responsive desktop and mobile layout
- Product catalogue, category filters, search and sorting
- Shopping bag stored in the browser
- WhatsApp order handoff to the number configured in `app.js`

## Important
This is the website storefront conversion. The uploaded source was a native Android app. Its Android Firebase authentication, Firestore admin dashboard, live order tracking and payment integration are not automatically usable by a browser website. Those require Firebase **Web app** configuration and security rules/API setup before enabling live accounts, admin management or online payment. Do not put private payment API keys in frontend JavaScript.
