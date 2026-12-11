let activeRoot: HTMLDetailsElement | undefined;
let dispose: (() => void) | undefined;
let listening = false;

export function stopArticleSummary(): void {
	dispose?.();
	dispose = undefined;
	activeRoot = undefined;
}

/** Progressive enhancement: the real summary remains in HTML at all times. */
export function initializeArticleSummary(): void {
	const root = document.querySelector<HTMLDetailsElement>("[data-ai-summary]");
	if (root === activeRoot && root?.isConnected) return;
	stopArticleSummary();
	if (!root) return;
	const readable = root.querySelector<HTMLElement>(".summary-readable");
	const typed = root.querySelector<HTMLElement>(".summary-typed");
	const skip = root.querySelector<HTMLButtonElement>("[data-summary-finish]");
	if (!readable || !typed || !skip) return;
	activeRoot = root;
	if (!listening) {
		window.addEventListener("pagehide", stopArticleSummary);
		window.addEventListener("pageshow", initializeArticleSummary);
		listening = true;
	}
	const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
	const chars = Array.from(readable.textContent || "");
	let timer: number | undefined;
	let observer: IntersectionObserver | undefined;
	let position = 0;
	let started = false;
	function finish() {
		if (timer !== undefined) window.clearTimeout(timer);
		timer = undefined;
		observer?.disconnect();
		root!.dataset.summaryState = "complete";
		typed!.hidden = true;
		skip!.hidden = true;
	}
	function tick() {
		if (!root!.isConnected || !root!.open || document.hidden || reduced.matches)
			return finish();
		typed!.textContent = chars.slice(0, ++position).join("");
		if (position >= chars.length) return finish();
		const last = chars[position - 1];
		timer = window.setTimeout(
			tick,
			/[。！？；…]/u.test(last) ? 110 : /[，、,:：]/u.test(last) ? 65 : 22,
		);
	}
	function start() {
		if (started) return;
		started = true;
		observer?.disconnect();
		if (reduced.matches || document.hidden || !root!.open || !chars.length)
			return finish();
		root!.dataset.summaryState = "typing";
		typed!.hidden = false;
		skip!.hidden = false;
		tick();
	}
	function onToggle() {
		if (!root!.open) finish();
	}
	function onVisibility() {
		if (document.hidden) finish();
	}
	function onMotion() {
		if (reduced.matches) finish();
	}
	function onSkip() {
		finish();
		root!.querySelector<HTMLElement>("summary")?.focus();
	}
	root.addEventListener("toggle", onToggle);
	skip.addEventListener("click", onSkip);
	document.addEventListener("visibilitychange", onVisibility);
	reduced.addEventListener("change", onMotion);
	dispose = () => {
		finish();
		root.removeEventListener("toggle", onToggle);
		skip.removeEventListener("click", onSkip);
		document.removeEventListener("visibilitychange", onVisibility);
		reduced.removeEventListener("change", onMotion);
	};
	if (
		root.dataset.summaryState === "complete" ||
		reduced.matches ||
		!("IntersectionObserver" in window)
	)
		finish();
	else {
		observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) start();
			},
			{ threshold: 0.2 },
		);
		observer.observe(root);
	}
}
