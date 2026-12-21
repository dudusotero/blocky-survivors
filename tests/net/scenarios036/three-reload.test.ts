import { sweep } from './sweep';

// specs/036-quick-returns-three SC-001 to SC-003: 3 players, the "reload" way, every page load.
sweep([0, 100, 200].map((load) => ({ count: 3, way: 'reload', load })));
