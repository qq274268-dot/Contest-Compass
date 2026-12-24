import {definitions} from '../site-actions.js';
// Cross-origin callers get only already-public contest evidence and stateless read-only
// computations from explicit categorical arguments. Never the local visitor's form.
export function registerActions(actions){for(const def of definitions('bridge'))actions.register(def)}
