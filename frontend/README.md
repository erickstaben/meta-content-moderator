# Frontend - Instagram Downloader

## Run locally

```bash
cp .env.example .env
npm install
npm run dev
```

App URL:

- [http://localhost:5173](http://localhost:5173)

## Required env

- `VITE_INSTAGRAM_CLIENT_ID`
- `VITE_INSTAGRAM_REDIRECT_URI`
- `VITE_API_URL`

## User flow

1. Open home page.
2. Click "Conectar Instagram".
3. Complete Instagram OAuth consent.
4. Callback stores JWT in local storage.
5. Dashboard lists consultants and enables MP4 download.
# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
