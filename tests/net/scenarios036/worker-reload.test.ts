import { sweep } from './sweep';

// specs/036-quick-returns-three SC-002: the relay Worker's rules, the "reload" way, load 0.
sweep([2, 3, 4].map((count) => ({ count, way: 'reload', load: 0, hub: true })));
