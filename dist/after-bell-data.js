import {chapters,enemyStats} from './after-bell-chapters.js';
import {compileBellData} from './after-bell-schema.js';
import {loadLevelData} from './level-data.js';
export const loadBellData=fetcher=>loadLevelData('after-bell-data',compileBellData,{chapters,enemyStats},fetcher);
