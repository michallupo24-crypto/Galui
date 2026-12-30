// The whole API as one Vercel function; the pages themselves are static files.
import { appFromEnv } from '../server/config.js';

const { app } = await appFromEnv();
export default app;
