import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const postsCollection = defineCollection({
	loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/posts" }),
	schema: z.object({
		title: z.string(),
		published: z.date(),
		updated: z.date().optional(),
		draft: z.boolean().optional().default(false),
		templateDemo: z.boolean().optional().default(false),
		description: z.string().optional().default(""),
		aiSummary: z
			.object({
				text: z.string().trim().min(20).max(400),
				source: z.string().trim().min(1),
				contentHash: z.string().regex(/^[a-f0-9]{64}$/),
			})
			.optional(),
		readingGuide: z
			.object({
				audience: z.string().trim().min(1),
				preparation: z.array(z.string().trim().min(1)).min(1),
				outcome: z.string().trim().min(1),
			})
			.optional(),
		image: z.string().optional().default(""),
		imageAlt: z.string().optional().default(""),
		imagePosition: z
			.enum(["center", "top", "bottom", "left", "right"])
			.optional(),
		tags: z.array(z.string()).optional().default([]),
		category: z.string().optional().nullable().default(""),
		lang: z.string().optional().default(""),
		pinned: z.boolean().optional().default(false),
		order: z.number().int().min(0).max(9999).optional().default(0),
		author: z.string().optional().default(""),
		sourceLink: z.string().optional().default(""),
		licenseName: z.string().optional().default(""),
		licenseUrl: z.string().optional().default(""),
		comment: z.boolean().optional().default(true),
		password: z.string().optional().default(""),
		passwordHint: z.string().optional().default(""),

		/* For internal use */
		prevTitle: z.string().default(""),
		prevSlug: z.string().default(""),
		nextTitle: z.string().default(""),
		nextSlug: z.string().default(""),
	}),
});

const specCollection = defineCollection({
	loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/spec" }),
	schema: z.object({}),
});

export const collections = {
	posts: postsCollection,
	spec: specCollection,
};
