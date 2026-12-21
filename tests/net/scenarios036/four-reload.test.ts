import { sweep } from './sweep';

// specs/036-quick-returns-three SC-001 to SC-003: 4 players, the "reload" way, every page load.
sweep([0, 100, 200].map((load) => ({ count: 4, way: 'reload', load })));
