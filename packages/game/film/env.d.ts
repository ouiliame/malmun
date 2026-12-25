/** The one shot this page was built for: vite.config.ts puts it here, so that a mistake in one shot never stops another. */
declare module 'the-shot' { const s: import('./rig/stage').Shot; export default s; }
