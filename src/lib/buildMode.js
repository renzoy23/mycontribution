// `vite build --mode homepage` (npm run build:homepage, used by Vercel) produces the public homepage only:
// no DemoPortal routes, login buttons or API code. The working sign-in must never ship on a public host that looks like SSS.
export const HOMEPAGE_ONLY = import.meta.env.MODE === 'homepage'
