type PetPosition = { x: number; y: number };
const initialized = new WeakSet<HTMLElement>();
const positionKey = "anxiu-music-pet-position-v2";
const legacyPositionKey = "anxiu-music-pet-position-v1";
const displayKey = "anxiu-music-pet-display-v1";

export function initializeMusicPetDrag() {
	const foundPet = document.querySelector<HTMLElement>("[data-music-pet]");
	const foundHandle = foundPet?.querySelector<HTMLElement>(
		"[data-pet-drag-handle]",
	);
	if (!foundPet || !foundHandle || initialized.has(foundPet)) return;
	const pet = foundPet;
	const handle = foundHandle;
	initialized.add(pet);
	const menu = pet.querySelector<HTMLButtonElement>("[data-pet-menu]");
	const settings = pet.querySelector<HTMLButtonElement>("[data-pet-settings]");
	const dialog = document.querySelector<HTMLDialogElement>(
		"[data-pet-settings-dialog]",
	);
	const petInput = dialog?.querySelector<HTMLInputElement>("[data-pet-scale]");
	const lyricInput = dialog?.querySelector<HTMLInputElement>(
		"[data-pet-lyric-scale]",
	);
	let position: PetPosition | undefined;
	let gesture:
		| {
				id: number;
				pointerX: number;
				pointerY: number;
				origin: PetPosition;
				moved: boolean;
		  }
		| undefined;
	let suppressClick = false;
	pet.dataset.dragging = "false";

	function setControls(open: boolean) {
		pet.dataset.controlsOpen = String(open);
		updatePanels();
		menu?.setAttribute("aria-expanded", String(open));
		menu?.setAttribute(
			"aria-label",
			open ? "收起宠物音乐控制" : "展开宠物音乐控制",
		);
	}
	menu?.addEventListener("click", () =>
		setControls(pet.dataset.controlsOpen !== "true"),
	);
	pet.addEventListener("keydown", (event: KeyboardEvent) => {
		if (event.key === "Escape") {
			setControls(false);
			menu?.focus();
		}
	});
	pet
		.querySelector('[data-pet-action="lyrics"]')
		?.addEventListener("click", () => setControls(false));

	function bounds() {
		const container = pet.getBoundingClientRect();
		const body = handle.getBoundingClientRect();
		if (body.width <= 0 || body.height <= 0) return;
		const width = document.documentElement?.clientWidth || window.innerWidth;
		const height = window.innerHeight;
		const offsetX = body.left - container.left;
		const offsetY = body.top - container.top;
		const minX = Math.min(12, Math.max(0, width - body.width)) - offsetX;
		const minY = Math.min(12, Math.max(0, height - body.height)) - offsetY;
		return {
			minX,
			minY,
			maxX: Math.max(minX, width - body.width - 12 - offsetX),
			maxY: Math.max(minY, height - body.height - 12 - offsetY),
		};
	}
	function updatePanels() {
		const container = pet.getBoundingClientRect();
		const body = handle.getBoundingClientRect();
		if (body.width <= 0 || body.height <= 0) return;
		const width = document.documentElement?.clientWidth || window.innerWidth;
		const height = window.innerHeight;
		const panels = [
			[pet.querySelector<HTMLElement>(".pet-hover-tools"), "tools"],
			[pet.querySelector<HTMLElement>(".pet-lyrics-space"), "lyrics"],
		] as const;
		for (const [panel, name] of panels) {
			if (!panel) continue;
			const size = panel.getBoundingClientRect();
			const below = height - 12 - (body.top + body.height);
			const above = body.top - 12;
			const flip = below < size.height + 8 && above > below;
			const left = Math.max(
				12,
				Math.min(
					Math.max(12, width - size.width - 12),
					body.left + (body.width - size.width) / 2,
				),
			);
			const top = Math.max(
				12,
				Math.min(
					Math.max(12, height - size.height - 12),
					flip ? body.top - size.height - 8 : body.top + body.height + 8,
				),
			);
			pet.dataset[name + "Side"] = flip ? "above" : "below";
			pet.style.setProperty(
				"--pet-" + name + "-left",
				left - container.left + "px",
			);
			pet.style.setProperty(
				"--pet-" + name + "-top",
				top - container.top + "px",
			);
			if (name === "tools")
				pet.style.setProperty(
					"--pet-tools-bridge-top",
					body.top - container.top + (flip ? -16 : body.height) + "px",
				);
		}
		const menuLeft = Math.max(
			12,
			Math.min(Math.max(12, width - 44 - 12), body.left + body.width - 14),
		);
		pet.style.setProperty("--pet-menu-left", menuLeft - container.left + "px");
	}
	function render(next: PetPosition) {
		pet.style.setProperty("left", next.x + "px");
		pet.style.setProperty("top", next.y + "px");
		pet.style.setProperty("right", "auto");
		pet.style.setProperty("bottom", "auto");
		updatePanels();
	}
	// Store a proportion of the available travel, rather than old viewport pixels.
	// A right/bottom position remains there after resize, zoom or a pet size change.
	function place(next: PetPosition) {
		const area = bounds();
		if (!area) return;
		const x = Math.max(area.minX, Math.min(area.maxX, next.x));
		const y = Math.max(area.minY, Math.min(area.maxY, next.y));
		position = {
			x:
				area.maxX > area.minX
					? (x - area.minX) / (area.maxX - area.minX)
					: (position?.x ?? 1),
			y:
				area.maxY > area.minY
					? (y - area.minY) / (area.maxY - area.minY)
					: (position?.y ?? 1),
		};
		render({ x, y });
	}
	function reflow() {
		if (!position) {
			updatePanels();
			return;
		}
		const area = bounds();
		if (!area) return;
		render({
			x: area.minX + position.x * (area.maxX - area.minX),
			y: area.minY + position.y * (area.maxY - area.minY),
		});
	}
	function save() {
		if (!position) return;
		try {
			localStorage.setItem(positionKey, JSON.stringify(position));
		} catch {
			/* Moving works without storage. */
		}
	}
	function resetPosition() {
		if (gesture) finish(gesture.id, true);
		position = undefined;
		for (const property of ["left", "top", "right", "bottom"])
			pet.style.removeProperty(property);
		reflow();
		try {
			localStorage.removeItem(positionKey);
			localStorage.removeItem(legacyPositionKey);
		} catch {
			/* Optional storage. */
		}
	}
	try {
		const stored = JSON.parse(localStorage.getItem(positionKey) || "null");
		if (
			stored &&
			[stored.x, stored.y].every(
				(value) =>
					typeof value === "number" &&
					Number.isFinite(value) &&
					value >= 0 &&
					value <= 1,
			)
		) {
			position = { x: stored.x, y: stored.y };
		}
		// v1 has no original viewport dimensions. Start at the CSS corner instead
		// of guessing and reproducing the old middle-of-screen placement.
	} catch {
		/* Invalid preferences must not affect music. */
	}

	let display = { petScale: 100, lyricScale: 100 };
	function scale(value: unknown, minimum: number) {
		return typeof value === "number" && Number.isFinite(value)
			? Math.max(minimum, Math.min(160, Math.round(value / 10) * 10))
			: 100;
	}
	try {
		const stored = JSON.parse(localStorage.getItem(displayKey) || "null");
		if (stored)
			display = {
				petScale: scale(stored.petScale, 60),
				lyricScale: scale(stored.lyricScale, 80),
			};
	} catch {
		/* Default sizes remain available when storage is blocked. */
	}
	function applyDisplay() {
		pet.style.setProperty("--pet-scale", String(display.petScale / 100));
		pet.style.setProperty(
			"--pet-lyric-scale",
			String(display.lyricScale / 100),
		);
		if (petInput) petInput.value = String(display.petScale);
		if (lyricInput) lyricInput.value = String(display.lyricScale);
		const petOutput = dialog?.querySelector<HTMLOutputElement>(
			"[data-pet-scale-value]",
		);
		const lyricOutput = dialog?.querySelector<HTMLOutputElement>(
			"[data-pet-lyric-scale-value]",
		);
		if (petOutput) petOutput.textContent = display.petScale + "%";
		if (lyricOutput) lyricOutput.textContent = display.lyricScale + "%";
		reflow();
	}
	function saveDisplay() {
		applyDisplay();
		try {
			localStorage.setItem(displayKey, JSON.stringify(display));
		} catch {
			/* Controls still work for this visit. */
		}
	}
	petInput?.addEventListener("input", () => {
		display.petScale = scale(Number(petInput.value), 60);
		saveDisplay();
	});
	lyricInput?.addEventListener("input", () => {
		display.lyricScale = scale(Number(lyricInput.value), 80);
		saveDisplay();
	});
	settings?.addEventListener("click", () => {
		setControls(false);
		if (dialog && !dialog.open) dialog.showModal();
	});
	dialog
		?.querySelector("[data-pet-settings-close]")
		?.addEventListener("click", () => dialog.close());
	dialog
		?.querySelector("[data-pet-size-reset]")
		?.addEventListener("click", () => {
			display = { petScale: 100, lyricScale: 100 };
			saveDisplay();
		});
	dialog
		?.querySelector("[data-pet-position-reset]")
		?.addEventListener("click", () => {
			resetPosition();
			dialog.close();
		});
	dialog?.addEventListener("close", reflow);
	applyDisplay();

	handle.addEventListener("pointerdown", (event: PointerEvent) => {
		if (event.button !== 0 || event.isPrimary === false || gesture) return;
		const rect = pet.getBoundingClientRect();
		gesture = {
			id: event.pointerId,
			pointerX: event.clientX,
			pointerY: event.clientY,
			origin: { x: rect.left, y: rect.top },
			moved: false,
		};
		suppressClick = false;
		try {
			handle.setPointerCapture(event.pointerId);
		} catch {
			/* Optional capture. */
		}
	});
	handle.addEventListener("pointermove", (event: PointerEvent) => {
		if (!gesture || event.pointerId !== gesture.id) return;
		const dx = event.clientX - gesture.pointerX;
		const dy = event.clientY - gesture.pointerY;
		if (!gesture.moved && Math.hypot(dx, dy) < 5) return;
		gesture.moved = true;
		setControls(false);
		pet.dataset.dragging = "true";
		event.preventDefault();
		place({ x: gesture.origin.x + dx, y: gesture.origin.y + dy });
	});
	function finish(pointerId: number, cancelled: boolean) {
		if (!gesture || gesture.id !== pointerId) return;
		const completed = gesture;
		gesture = undefined;
		pet.dataset.dragging = "false";
		if (completed.moved) {
			if (cancelled) place(completed.origin);
			else {
				suppressClick = true;
				save();
			}
		}
		try {
			if (handle.hasPointerCapture(pointerId))
				handle.releasePointerCapture(pointerId);
		} catch {
			/* A cancelled pointer may have lost capture already. */
		}
	}
	handle.addEventListener("pointerup", (event: PointerEvent) =>
		finish(event.pointerId, false),
	);
	handle.addEventListener("pointercancel", (event: PointerEvent) =>
		finish(event.pointerId, true),
	);
	handle.addEventListener("lostpointercapture", (event: PointerEvent) =>
		finish(event.pointerId, true),
	);
	handle.addEventListener(
		"click",
		(event) => {
			if (!suppressClick) return;
			suppressClick = false;
			event.preventDefault();
			event.stopPropagation();
		},
		{ capture: true },
	);
	handle.addEventListener("keydown", (event: KeyboardEvent) => {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		if (event.key === "Home") {
			event.preventDefault();
			resetPosition();
			return;
		}
		const direction: Record<string, PetPosition> = {
			ArrowLeft: { x: -1, y: 0 },
			ArrowRight: { x: 1, y: 0 },
			ArrowUp: { x: 0, y: -1 },
			ArrowDown: { x: 0, y: 1 },
		};
		const delta = direction[event.key];
		if (!delta) return;
		event.preventDefault();
		const step = event.shiftKey ? 1 : 10;
		const rect = pet.getBoundingClientRect();
		place({ x: rect.left + delta.x * step, y: rect.top + delta.y * step });
		save();
	});
	window.addEventListener("resize", () => {
		if (gesture) finish(gesture.id, false);
		reflow();
	});
	// Media-query dimensions and font scaling can change the pet without a
	// window resize. Keep the same normalized anchor after that layout settles.
	if (typeof ResizeObserver !== "undefined") {
		const observer = new ResizeObserver(reflow);
		observer.observe(pet);
		// Modal scroll locks can change usable width without a window resize.
		if (document.documentElement) observer.observe(document.documentElement);
		for (const panel of [
			pet.querySelector(".pet-hover-tools"),
			pet.querySelector(".pet-lyrics-space"),
		]) {
			if (panel) observer.observe(panel);
		}
	}
}
