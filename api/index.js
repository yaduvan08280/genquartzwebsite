// Vercel entry point: every /api/* request is rewritten here (see vercel.json).
import { nodeApi } from '../server/node-adapter.mjs';
export default nodeApi;
