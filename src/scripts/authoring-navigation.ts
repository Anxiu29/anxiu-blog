type Options = {
	canLeave: () => boolean;
	hasChanges: () => boolean;
	backup: () => void;
	cleanup: () => void;
};

// Global handlers belong to one editor visit, never to the persistent player.
export function bindAuthoringNavigation(options: Options) {
	const controller = new AbortController();
	const { signal } = controller;
	const historyIndex = window.history.state?.index;
	let restoringHistory = false;
	window.addEventListener(
		"beforeunload",
		(event) => {
			if (!options.hasChanges()) return;
			options.backup();
			event.preventDefault();
			Reflect.set(event, "returnValue", "");
		},
		{ signal },
	);
	document.addEventListener(
		"astro:before-swap",
		(event) => {
			if (
				restoringHistory &&
				event.navigationType === "traverse" &&
				window.history.state?.index === historyIndex &&
				event.to.href === event.from.href
			) {
				restoringHistory = false;
				event.swap = () => {};
				return;
			}
			// Astro 的 preparation.preventDefault() 会改用整页导航，不能用来取消离开。
			// 到实际交换前再检查，也保护加载下一页期间的新输入和保存操作。
			if (!options.canLeave()) {
				event.to = event.from;
				event.swap = () => {
					const currentIndex = window.history.state?.index;
					if (
						event.navigationType === "traverse" &&
						Number.isFinite(historyIndex) &&
						Number.isFinite(currentIndex)
					) {
						const offset = historyIndex - currentIndex;
						if (offset) {
							restoringHistory = true;
							window.history.go(offset);
						}
					}
				};
				return;
			}
			options.backup();
			controller.abort();
			options.cleanup();
		},
		{ signal },
	);
	return controller;
}
