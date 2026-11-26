import { writeFleet } from '../write-fleet.mjs';
import { fleet } from './fleet.mjs';

await writeFleet(fleet, new URL('.', import.meta.url));
