import type { QuizPack } from '../types.js';
import { generalPack } from './general.js';

// Add new packs here. They are validated when the server starts and in the unit tests.
export const allPacks: readonly QuizPack[] = [generalPack];
