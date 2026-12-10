import { existsSync } from "node:fs";
import { handleAuthoring } from "./authoring.mjs";

export function createAuthoringNodeHandler() {
	if (existsSync(".env.local")) process.loadEnvFile(".env.local");
	return async (req, res, next) => {
		if (!req.url?.startsWith("/api/authoring/")) return next();
		try {
			const chunks = [];
			let size = 0;
			for await (const chunk of req) {
				size += chunk.length;
				if (size > 3000000) {
					res.writeHead(413, {
						"Content-Type": "application/json",
						"Cache-Control": "no-store",
					});
					res.end(JSON.stringify({ error: "请求过大。" }));
					return;
				}
				chunks.push(chunk);
			}
			const headers = new Headers();
			for (const [name, value] of Object.entries(req.headers))
				if (value)
					headers.set(name, Array.isArray(value) ? value.join(", ") : value);
			const response = await handleAuthoring(
				new Request(`http://${req.headers.host || "localhost"}${req.url}`, {
					method: req.method,
					headers,
					...(!["GET", "HEAD"].includes(req.method)
						? { body: Buffer.concat(chunks) }
						: {}),
				}),
			);
			res.statusCode = response.status;
			response.headers.forEach((value, name) => {
				if (name !== "set-cookie") res.setHeader(name, value);
			});
			const cookies = response.headers.getSetCookie();
			if (cookies.length) res.setHeader("Set-Cookie", cookies);
			res.end(Buffer.from(await response.arrayBuffer()));
		} catch {
			res.writeHead(500, {
				"Content-Type": "application/json",
				"Cache-Control": "no-store",
			});
			res.end(JSON.stringify({ error: "本地后台接口异常，请检查环境配置。" }));
		}
	};
}

export function authoringDevPlugin() {
	const handler = createAuthoringNodeHandler();
	const install = (server) => () =>
		server.middlewares.stack.unshift({ route: "", handle: handler });
	return {
		name: "anxiu-authoring-api",
		enforce: "post",
		configureServer: install,
	};
}
