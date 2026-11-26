import { writeFleet } from '../write-fleet.mjs';
import { fleet } from './fleet.mjs';

const directory = new URL('.', import.meta.url);
await writeFleet(fleet, directory, { initialStudy:'SHRIKE' });
