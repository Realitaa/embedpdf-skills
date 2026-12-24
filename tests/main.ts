// Opens one host by its name: /?react-persistence
const hosts = import.meta.glob<{ mount(target: HTMLElement): void }>('./hosts/*.{ts,tsx}');
const name = location.search.slice(1);
const key = Object.keys(hosts).find((path) => path.replace(/^.*\/|\.\w+$/g, '') === name);
if (!key) throw new Error(`No host "${name}"`);
(await hosts[key]()).mount(document.getElementById('app')!);
