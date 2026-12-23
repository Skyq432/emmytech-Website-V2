// Per-site settings for the Read the Room phone screens (website copy). The game itself runs
// in Emmytech OS, so the phones send their actions there; the OS allows this site to call it.
export const PLAY = `${(process.env.NEXT_PUBLIC_RTR_API_BASE || 'https://emmytechnolocrm.netlify.app').replace(/\/+$/, '')}/api/rtr/play`;
export const ROOM_PATH = '/play/room';
