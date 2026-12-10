export type PetPreferences = {
	petScale: number;
	lyricScale: number;
	layout: "horizontal" | "vertical" | "scroll";
	visible: boolean;
	animations: boolean;
	locked: boolean;
	controls: boolean;
	nextLine: boolean;
	highlight: boolean;
	font: "sans" | "serif" | "round";
	color: "auto" | "sky" | "mint" | "amber" | "rose";
	opacity: number;
	width: number;
	verticalHeight: number;
	offset: number;
};
export const defaultPetPreferences: PetPreferences = {
	petScale: 100,
	lyricScale: 140,
	layout: "horizontal",
	visible: true,
	animations: true,
	locked: false,
	controls: false,
	nextLine: true,
	highlight: true,
	font: "sans",
	color: "auto",
	opacity: 100,
	width: 320,
	verticalHeight: 240,
	offset: 0,
};
export const petPreferencesKey = "anxiu-music-pet-settings-v1";
const displayKey = "anxiu-music-pet-display-v1";
export const petColors = {
	auto: "",
	sky: "#247da9",
	mint: "#287e69",
	amber: "#98661c",
	rose: "#ad5075",
};
export function normalizePetPreferences(value: unknown): PetPreferences {
	const input =
		value && typeof value === "object"
			? (value as Record<string, unknown>)
			: {};
	const result = { ...defaultPetPreferences };
	const number = (
		key: keyof PetPreferences,
		min: number,
		max: number,
		step = 1,
	) => {
		const value = input[key];
		return typeof value === "number" && Number.isFinite(value)
			? Math.max(min, Math.min(max, Math.round(value / step) * step))
			: Number(defaultPetPreferences[key]);
	};
	result.petScale = number("petScale", 40, 120, 10);
	result.lyricScale = number("lyricScale", 100, 240, 10);
	result.opacity = number("opacity", 30, 100, 5);
	result.width = number("width", 180, 600, 20);
	result.verticalHeight = number("verticalHeight", 120, 400, 20);
	result.offset = number("offset", -5, 5, 0.5);
	for (const key of [
		"visible",
		"animations",
		"locked",
		"controls",
		"nextLine",
		"highlight",
	] as const)
		if (typeof input[key] === "boolean") result[key] = input[key];
	if (["horizontal", "vertical", "scroll"].includes(String(input.layout)))
		result.layout = input.layout as PetPreferences["layout"];
	if (["sans", "serif", "round"].includes(String(input.font)))
		result.font = input.font as PetPreferences["font"];
	if (Object.hasOwn(petColors, String(input.color)))
		result.color = input.color as PetPreferences["color"];
	return result;
}
let currentPreferences: PetPreferences | undefined;
export function readPetPreferences(
	storage?: Pick<Storage, "getItem">,
): PetPreferences {
	if (!storage && currentPreferences) return { ...currentPreferences };
	try {
		const target = storage ?? localStorage;
		const settings = JSON.parse(target.getItem(petPreferencesKey) || "null");
		const sizes = JSON.parse(target.getItem(displayKey) || "null");
		return normalizePetPreferences({ ...settings, ...sizes });
	} catch {
		return { ...defaultPetPreferences };
	}
}
export function applyPetPreferences(settings: PetPreferences) {
	for (const pet of document.querySelectorAll<HTMLElement>(
		"[data-music-pet], [data-pet-preview]",
	)) {
		pet.dataset.lyricLayout = settings.layout;
		pet.dataset.petVisible = String(settings.visible);
		pet.tabIndex = settings.visible ? 0 : -1;
		for (const control of pet.querySelectorAll<HTMLElement>(
			".pet-stage, .pet-mobile-menu, .pet-hover-tools",
		))
			control.inert = !settings.visible;
		pet.dataset.petMotion = String(settings.animations);
		pet.dataset.petLocked = String(settings.locked);
		pet.dataset.petTools = String(settings.controls);
		pet.dataset.lyricNext = String(settings.nextLine);
		pet.dataset.lyricHighlight = String(settings.highlight);
		pet.dataset.lyricFont = settings.font;
		pet.dataset.lyricOffset = String(settings.offset);
		pet.style.setProperty("--pet-scale", String(settings.petScale / 100));
		pet.style.setProperty(
			"--pet-lyric-scale",
			String(settings.lyricScale / 100),
		);
		pet.style.setProperty(
			"--pet-lyric-opacity",
			String(settings.opacity / 100),
		);
		pet.style.setProperty("--pet-lyric-width", `${settings.width}px`);
		pet.style.setProperty(
			"--pet-vertical-height",
			`${settings.verticalHeight}px`,
		);
		if (settings.color === "auto")
			pet.style.removeProperty("--pet-lyric-color");
		else pet.style.setProperty("--pet-lyric-color", petColors[settings.color]);
	}
}
export function writePetPreferences(value: PetPreferences) {
	const settings = normalizePetPreferences(value);
	currentPreferences = settings;
	let saved = true;
	try {
		localStorage.setItem(petPreferencesKey, JSON.stringify(settings));
		localStorage.setItem(
			displayKey,
			JSON.stringify({
				petScale: settings.petScale,
				lyricScale: settings.lyricScale,
			}),
		);
	} catch {
		saved = false;
	}
	applyPetPreferences(settings);
	window.dispatchEvent(
		new CustomEvent("music-pet:change", { detail: settings }),
	);
	return saved;
}
let listening = false;
export function initializePetPreferences() {
	applyPetPreferences(readPetPreferences());
	if (listening) return;
	listening = true;
	window.addEventListener("music-pet:change", (event) => {
		const detail = (event as CustomEvent<Partial<PetPreferences>>).detail;
		currentPreferences = normalizePetPreferences({
			...readPetPreferences(),
			...detail,
		});
		applyPetPreferences(currentPreferences);
	});
	window.addEventListener("storage", (event) => {
		if (
			event.key !== petPreferencesKey &&
			event.key !== displayKey &&
			event.key !== null
		)
			return;
		currentPreferences = undefined;
		const settings = readPetPreferences();
		applyPetPreferences(settings);
		window.dispatchEvent(
			new CustomEvent("music-pet:change", { detail: settings }),
		);
	});
}

// Keep long sentences in one vertical column and reveal the rest with playback.
export function syncVerticalLyrics(scope: HTMLElement, progress: number) {
	const current = scope.querySelector<HTMLElement>(".pet-current-line");
	const next = scope.querySelector<HTMLElement>(".pet-next-line");
	if (next) next.scrollTop = 0;
	if (!current) return;
	const fraction = Number.isFinite(progress)
		? Math.max(0, Math.min(1, progress))
		: 0;
	current.scrollTop =
		scope.dataset.lyricLayout === "vertical"
			? Math.max(0, current.scrollHeight - current.clientHeight) * fraction
			: 0;
}
