import {chapters,enemyStats} from './dungeon-chapters.js';
import {compileDungeonData} from './dungeon-schema.js';
import {loadLevelData} from './level-data.js';
export const loadDungeonData=fetcher=>loadLevelData('dungeon-data',compileDungeonData,{chapters,enemyStats},fetcher);
