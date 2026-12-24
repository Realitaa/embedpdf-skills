import { mount as start } from 'svelte';
import Report from '../.generated/embedpdf-svelte/skill/Report.svelte';

export const mount = (target: HTMLElement) => void start(Report, { target, props: { src: '/report.pdf' } });
