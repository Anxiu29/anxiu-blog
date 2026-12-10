import { parseArgs } from "node:util";
import { preview } from "astro";
import { createAuthoringNodeHandler } from "../server/authoring-dev.mjs";

// Astro 静态 preview 不加载用户的 Vite 插件；在同一 HTTP 服务前接入后台。
const { values } = parseArgs({
	options: {
		host: { type: "string", default: "127.0.0.1" },
		port: { type: "string", default: "4321" },
	},
});
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535)
	throw Error("预览端口必须为 1–65535 的整数。");
const handler = createAuthoringNodeHandler();
const app = await preview({ server: { host: values.host, port } });
const listeners = app.server.listeners("request");
app.server.removeAllListeners("request");
app.server.on("request", (req, res) => {
	void handler(req, res, () => {
		for (const listener of listeners) listener.call(app.server, req, res);
	});
});
