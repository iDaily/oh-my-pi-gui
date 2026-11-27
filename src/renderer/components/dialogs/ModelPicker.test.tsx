/**
 * Model picker list order: models inside a provider follow the name the row
 * shows (display name, else id), with the id breaking ties. Provider groups
 * stay in alphabetical order.
 */
import { parseHTML } from "linkedom";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AvailableModelsResult, ModelInfo, RpcResponse, RpcSessionState } from "../../../shared/rpc-types";
import { I18nProvider } from "../../lib/i18n";
import { useModelStore } from "../../stores/model";
import { useSessionStore } from "../../stores/session";
import { useUiStore } from "../../stores/ui";
import { ModelPicker } from "./ModelPicker";

const { document, window, Event, HTMLElement, Element, Node } = parseHTML("<html><body></body></html>");
Object.assign(globalThis as Record<string, unknown>, {
	document,
	window,
	Event,
	HTMLElement,
	Element,
	Node,
	requestAnimationFrame: (callback: () => void) => {
		callback();
		return 0;
	},
	IS_REACT_ACT_ENVIRONMENT: true,
});

let root: Root;

function model(provider: string, id: string, name?: string): ModelInfo {
	return { provider, id, ...(name ? { name } : {}) };
}

const MODELS: ModelInfo[] = [
	model("zeta", "m-mid", "Mid"),
	model("zeta", "m-b", "Alpha"),
	model("zeta", "m-a", "Alpha"),
	model("zeta", "plain-z"),
	model("zeta", "plain-a"),
	model("alpha", "zulu", "Zulu"),
];

function catalog(): AvailableModelsResult {
	return { models: MODELS, discoveryStates: [], refreshPending: false, generation: 1 };
}

function ok(data?: unknown): RpcResponse {
	return { type: "response", command: "x", success: true, data };
}

/** Only the fields the picker reads. */
function sessionWith(current: ModelInfo): RpcSessionState {
	return {
		model: current,
		thinkingLevel: undefined,
		isStreaming: false,
		isCompacting: false,
		steeringMode: "all",
		followUpMode: "all",
		interruptMode: "immediate",
		cwd: "/repo",
		sessionId: "s",
		fastModeEnabled: false,
		fastModeActive: false,
		tokensPerSecond: null,
		autoCompactionEnabled: false,
		autoRetryEnabled: false,
		messageCount: 0,
		queuedMessageCount: 0,
		todoPhases: [],
		planModeEnabled: false,
		agentsPaused: false,
	};
}

async function mount(element: ReactElement): Promise<void> {
	root = createRoot(document.body as unknown as Element);
	await act(async () => {
		root.render(<I18nProvider>{element}</I18nProvider>);
	});
	await act(async () => {});
}

afterEach(async () => {
	await act(async () => root?.unmount());
	delete (window as unknown as { omp?: unknown }).omp;
	useUiStore.getState().closeModelPicker();
	useModelStore.getState().reset();
	useSessionStore.getState().reset();
	vi.restoreAllMocks();
});

describe("ModelPicker", () => {
	it("lists each provider's models by the name shown and keeps providers alphabetical", async () => {
		(window as unknown as { omp?: unknown }).omp = {
			rpc: {
				getLoginProviders: vi.fn(async () => ok({ providers: [] })),
				getAvailableModels: vi.fn(async () => ok(catalog())),
			},
		};
		useSessionStore.getState().setStatus("ready", "/repo");
		useModelStore.getState().setFromState(sessionWith(model("zeta", "m-mid", "Mid")));
		useUiStore.getState().openModelPicker();

		await mount(<ModelPicker />);

		const groups = [...document.body.querySelectorAll('[role="group"]')];
		expect(groups.map(group => group.getAttribute("aria-label"))).toEqual(["alpha", "zeta"]);
		const options = [...(groups[1]?.querySelectorAll('[role="option"]') ?? [])];
		expect(options.map(option => option.querySelector("span")?.textContent?.trim())).toEqual([
			"Alpha",
			"Alpha",
			"Mid",
			"plain-a",
			"plain-z",
		]);
		expect(options.map(option => option.querySelector(".font-mono")?.textContent?.trim())).toEqual([
			"m-a",
			"m-b",
			"m-mid",
			undefined,
			undefined,
		]);
	});
});
