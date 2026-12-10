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
	const lyricHandle = pet.querySelector<HTMLElement>(
		"[data-pet-lyrics-drag-handle]",
	);
	const dragHandles = lyricHandle ? [handle, lyricHandle] : [handle];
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
	const contextMenu = pet.querySelector<HTMLElement>("[data-pet-context-menu]");
	let contextInvoker: HTMLElement | undefined;
	let touchHold:
		| {
				id: number;
				x: number;
				y: number;
				target: HTMLElement;
				timer: number;
				opened: boolean;
		  }
		| undefined;
	let position: PetPosition | undefined;
	let gesture:
		| {
				id: number;
				target: HTMLElement;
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
		reflow();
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

	function panels() {
		return [
			[pet.querySelector<HTMLElement>(".pet-hover-tools"), "tools"],
			[pet.querySelector<HTMLElement>(".pet-lyrics-space"), "lyrics"],
		] as const;
	}
	function bounds() {
		const container = pet.getBoundingClientRect();
		const body = handle.getBoundingClientRect();
		if (
			(body.width <= 0 || body.height <= 0) &&
			pet.dataset.petVisible !== "false"
		)
			return;
		const width = document.documentElement?.clientWidth || window.innerWidth;
		const height = window.innerHeight;
		const offsetX = body.left - container.left;
		const offsetY = body.top - container.top;
		// Position belongs to the character, independent of any lyric/control size.
		const minX = 12 - offsetX;
		const minY = 12 - offsetY;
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
		if (
			(body.width <= 0 || body.height <= 0) &&
			pet.dataset.petVisible !== "false"
		)
			return;
		const width = document.documentElement?.clientWidth || window.innerWidth;
		const height = window.innerHeight;
		const clamp = (value: number, size: number, limit: number) =>
			Math.max(12, Math.min(Math.max(12, limit - size - 12), value));
		pet.style.setProperty(
			"--pet-lyric-available-height",
			`${Math.max(1, height - 24)}px`,
		);
		pet.style.setProperty(
			"--pet-lyric-available-width",
			`${Math.max(1, width - 24)}px`,
		);
		const tools = pet.querySelector<HTMLElement>(".pet-hover-tools");
		pet.dataset.controlsExpanded = String(
			!!tools &&
				(typeof getComputedStyle === "undefined" ||
					getComputedStyle(tools).visibility === "visible"),
		);
		for (const [panel, name] of panels()) {
			if (!panel) continue;
			let size = panel.getBoundingClientRect();
			let side = "below";
			let left = clamp(
				body.left + (body.width - size.width) / 2,
				size.width,
				width,
			);
			let top = body.bottom + 8;
			if (name === "lyrics" && pet.dataset.petVisible === "false") {
				// With no character, the shared anchor is the lyric center itself.
				side = "center";
				top = clamp(body.top - size.height / 2, size.height, height);
			} else if (top + size.height > height - 12) {
				if (body.top - size.height - 8 >= 12) {
					side = "above";
					top = body.top - size.height - 8;
				} else if (
					name === "lyrics" &&
					Math.max(body.left - 20, width - body.right - 20) >= size.width
				) {
					side = body.left > width - body.right ? "left" : "right";
					left = side === "left" ? body.left - size.width - 8 : body.right + 8;
					top = clamp(
						body.top + (body.height - size.height) / 2,
						size.height,
						height,
					);
				} else {
					// Narrow/short viewports: fit the lyric into the larger vertical gap.
					const below = height - body.bottom - 20;
					const above = body.top - 20;
					side = above > below ? "above" : "below";
					if (name === "lyrics") {
						pet.style.setProperty(
							"--pet-lyric-available-height",
							`${Math.max(1, side === "above" ? above : below)}px`,
						);
						size = panel.getBoundingClientRect();
					}
					top = side === "above" ? body.top - size.height - 8 : body.bottom + 8;
				}
			}
			pet.dataset[`${name}Side`] = side;
			pet.style.setProperty(`--pet-${name}-left`, `${left - container.left}px`);
			pet.style.setProperty(
				`--pet-${name}-top`,
				`${clamp(top, size.height, height) - container.top}px`,
			);
			if (name === "tools") {
				pet.style.setProperty(
					"--pet-tools-bridge-top",
					`${(side === "above" ? body.top - 16 : body.bottom) - container.top}px`,
				);
			}
		}
		// On a small cat the 44px touch button must sit beside the drag handle.
		const menuLeft = clamp(
			body.right + 52 <= width - 12 ? body.right + 8 : body.left - 52,
			44,
			width,
		);
		pet.style.setProperty("--pet-menu-left", `${menuLeft - container.left}px`);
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
		const area = bounds();
		if (!area) return;
		render({
			x: area.minX + (position?.x ?? 1) * (area.maxX - area.minX),
			y: area.minY + (position?.y ?? 1) * (area.maxY - area.minY),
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

	let display = { petScale: 100, lyricScale: 140 };
	function scale(
		value: unknown,
		minimum: number,
		maximum: number,
		fallback: number,
	) {
		return typeof value === "number" && Number.isFinite(value)
			? Math.max(minimum, Math.min(maximum, Math.round(value / 10) * 10))
			: fallback;
	}
	try {
		const stored = JSON.parse(localStorage.getItem(displayKey) || "null");
		if (stored)
			display = {
				petScale: scale(stored.petScale, 40, 120, 100),
				lyricScale: scale(stored.lyricScale, 100, 240, 140),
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
		if (typeof CustomEvent !== "undefined")
			window.dispatchEvent(
				new CustomEvent("music-pet:change", { detail: display }),
			);
		try {
			localStorage.setItem(displayKey, JSON.stringify(display));
		} catch {
			/* Controls still work for this visit. */
		}
	}
	petInput?.addEventListener("input", () => {
		display.petScale = scale(Number(petInput.value), 40, 120, 100);
		saveDisplay();
	});
	lyricInput?.addEventListener("input", () => {
		display.lyricScale = scale(Number(lyricInput.value), 100, 240, 140);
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
			display = { petScale: 100, lyricScale: 140 };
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
	window.addEventListener("music-pet:change", (event) => {
		const next = (
			event as CustomEvent<{ petScale?: number; lyricScale?: number }>
		).detail;
		if (next)
			display = {
				petScale: scale(next.petScale ?? display.petScale, 40, 120, 100),
				lyricScale: scale(next.lyricScale ?? display.lyricScale, 100, 240, 140),
			};
		applyDisplay();
	});

	function clearTouchHold() {
		if (!touchHold) return;
		window.clearTimeout(touchHold.timer);
		touchHold = undefined;
	}
	function closeContextMenu() {
		if (contextMenu?.isConnected && contextMenu.matches(":popover-open"))
			contextMenu.hidePopover();
	}
	function openContextMenu(
		x: number,
		y: number,
		invoker: HTMLElement,
		focus = true,
	) {
		if (!contextMenu) return;
		contextInvoker = invoker;
		setControls(false);
		if (!contextMenu.matches(":popover-open")) contextMenu.showPopover();
		const rect = contextMenu.getBoundingClientRect();
		const width = document.documentElement.clientWidth || window.innerWidth;
		contextMenu.style.left =
			Math.max(8, Math.min(x, width - rect.width - 8)) + "px";
		contextMenu.style.top =
			Math.max(8, Math.min(y, window.innerHeight - rect.height - 8)) + "px";
		if (focus)
			contextMenu
				.querySelector<HTMLAnchorElement>("a")
				?.focus({ preventScroll: true });
	}
	function startTouchHold(event: PointerEvent, target: HTMLElement) {
		if (event.pointerType !== "touch" || !contextMenu) return;
		clearTouchHold();
		const held = {
			id: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			target,
			timer: 0,
			opened: false,
		};
		held.timer = window.setTimeout(() => {
			if (touchHold !== held) return;
			held.opened = true;
			suppressClick = true;
			openContextMenu(held.x, held.y, held.target, false);
		}, 650);
		touchHold = held;
		try {
			target.setPointerCapture(event.pointerId);
		} catch {
			/* Optional capture. */
		}
	}
	if (contextMenu) {
		document.addEventListener(
			"pointerdown",
			(event) => {
				if (event.target instanceof Node && !contextMenu.contains(event.target))
					closeContextMenu();
			},
			true,
		);
		document.addEventListener(
			"keydown",
			(event) => {
				if (event.key !== "Escape" || !contextMenu.matches(":popover-open"))
					return;
				event.preventDefault();
				event.stopPropagation();
				closeContextMenu();
				contextInvoker?.focus({ preventScroll: true });
			},
			true,
		);
		contextMenu.addEventListener("click", (event) => {
			if ((event.target as HTMLElement).closest("a")) closeContextMenu();
		});
		contextMenu.addEventListener("keydown", (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				closeContextMenu();
				contextInvoker?.focus({ preventScroll: true });
			} else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
				event.preventDefault();
				contextMenu.querySelector<HTMLAnchorElement>("a")?.focus();
			}
		});
		document.addEventListener("astro:before-swap", () => {
			clearTouchHold();
			closeContextMenu();
		});
	}
	function finish(pointerId: number, cancelled: boolean) {
		if (touchHold?.id === pointerId) {
			if (touchHold.opened) suppressClick = true;
			clearTouchHold();
		}
		if (!gesture || gesture.id !== pointerId) return;
		const completed = gesture;
		gesture = undefined;
		pet.dataset.dragging = "false";
		delete pet.dataset.dragSource;
		if (completed.moved) {
			if (cancelled) place(completed.origin);
			else {
				suppressClick = true;
				save();
			}
		}
		try {
			if (completed.target.hasPointerCapture(pointerId))
				completed.target.releasePointerCapture(pointerId);
		} catch {
			/* A cancelled pointer may have lost capture already. */
		}
		reflow();
	}
	for (const dragHandle of dragHandles) {
		dragHandle.addEventListener("contextmenu", (event: MouseEvent) => {
			if (!contextMenu) return;
			event.preventDefault();
			openContextMenu(
				event.clientX,
				event.clientY,
				dragHandle,
				!touchHold?.opened,
			);
		});
		dragHandle.addEventListener("keydown", (event: KeyboardEvent) => {
			if (
				event.key !== "ContextMenu" &&
				!(event.shiftKey && event.key === "F10")
			)
				return;
			if (!contextMenu) return;
			event.preventDefault();
			event.stopPropagation();
			const rect = dragHandle.getBoundingClientRect();
			openContextMenu(rect.left, rect.bottom, dragHandle);
		});
		dragHandle.addEventListener("pointerenter", reflow);
		dragHandle.addEventListener("pointerdown", (event: PointerEvent) => {
			if (event.button !== 0 || event.isPrimary === false || gesture) return;
			startTouchHold(event, dragHandle);
			if (pet.dataset.petLocked === "true") return;
			// Prevent native image/link dragging from cancelling pointer capture near the header.
			event.preventDefault();
			const rect = pet.getBoundingClientRect();
			gesture = {
				id: event.pointerId,
				target: dragHandle,
				pointerX: event.clientX,
				pointerY: event.clientY,
				origin: { x: rect.left, y: rect.top },
				moved: false,
			};
			pet.dataset.dragSource = dragHandle === handle ? "pet" : "lyrics";
			suppressClick = false;
			try {
				dragHandle.setPointerCapture(event.pointerId);
			} catch {
				/* Optional capture. */
			}
		});
		dragHandle.addEventListener("pointermove", (event: PointerEvent) => {
			if (touchHold?.id === event.pointerId) {
				if (touchHold.opened) {
					event.preventDefault();
					return;
				}
				if (
					Math.hypot(
						event.clientX - touchHold.x,
						event.clientY - touchHold.y,
					) >= 5
				)
					clearTouchHold();
			}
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
		dragHandle.addEventListener("pointerup", (event: PointerEvent) =>
			finish(event.pointerId, false),
		);
		dragHandle.addEventListener("pointercancel", (event: PointerEvent) =>
			finish(event.pointerId, true),
		);
		dragHandle.addEventListener("lostpointercapture", (event: PointerEvent) =>
			finish(event.pointerId, true),
		);
		dragHandle.addEventListener(
			"click",
			(event) => {
				if (!suppressClick) return;
				suppressClick = false;
				event.preventDefault();
				event.stopPropagation();
			},
			{ capture: true },
		);
		dragHandle.addEventListener("keydown", (event: KeyboardEvent) => {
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
			if (pet.dataset.petLocked === "true") return;
			const delta = direction[event.key];
			if (!delta) return;
			event.preventDefault();
			const step = event.shiftKey ? 1 : 10;
			const rect = pet.getBoundingClientRect();
			place({ x: rect.left + delta.x * step, y: rect.top + delta.y * step });
			save();
		});
	}
	pet.addEventListener("pointerenter", reflow);
	pet.addEventListener("pointerleave", reflow);
	// Focus-visible styles settle after the focus event has been dispatched.
	pet.addEventListener("focusin", () => requestAnimationFrame(reflow));
	pet.addEventListener("focusout", () => requestAnimationFrame(reflow));
	window.addEventListener("resize", () => {
		clearTouchHold();
		closeContextMenu();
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
