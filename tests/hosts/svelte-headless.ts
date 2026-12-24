import { mount as start } from 'svelte';
import Reader from '../.generated/embedpdf-svelte/headless/Reader.svelte';

export const mount = (target: HTMLElement) => void start(Reader, { target });
