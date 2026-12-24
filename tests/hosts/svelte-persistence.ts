import { mount as start } from 'svelte';
import Host from './SvelteHost.svelte';

export const mount = (target: HTMLElement) => void start(Host, { target });
