import {
	type AssetLoader,
	AssetManager,
	type EngineRuntime,
	type MobileInputControlsPort,
	type RendererPort,
	type RuntimeSceneManifestData,
} from "@ainekio/engine";
import {
	type BrowserAudioBufferLike,
	type BrowserAudioBufferSourceNodeLike,
	type BrowserAudioContextLike,
	BrowserAudioManager,
	type BrowserAudioNodeLike,
	type BrowserGainNodeLike,
	BrowserInputAdapter,
	type BrowserPlatform,
	createBrowserAudioAssetDisposer,
	createBrowserAudioAssetLoader,
} from "@ainekio/engine/adapters/browser";
import { createRapierPhysicsAdapter } from "@ainekio/engine/adapters/rapier";
import {
	ThreeRendererAdapter,
	createThreeAssetObjectResolver,
	loadDefaultThreeRuntime,
	registerThreeAssetLoaders,
} from "@ainekio/engine/adapters/three";
import { type GameHudState, createMegamealGameRuntime } from "../game/index.js";
import type {
	RuntimeDiagnosticToggleResult,
	RuntimeDiagnosticsState,
	RuntimeSceneRequestResult,
	RuntimeSceneState,
} from "../game/runtime/index.js";
import type { MultiplayerSession } from "../multiplayer/index.js";
import { runtimeSettings } from "./levelPackageDiscovery.js";

export type GameClientMountOptions = {
	readonly canvas: HTMLCanvasElement;
	readonly platform: BrowserPlatform;
	readonly runtimeManifest?: RuntimeSceneManifestData;
	readonly multiplayer?: MultiplayerSession;
};

export type GameClientMount = {
	readonly runtime: EngineRuntime;
	readonly mobileControls: MobileInputControlsPort;
	readonly threeRenderer: ThreeRendererAdapter;
	runtimeSceneState(): RuntimeSceneState;
	requestRuntimeScene(runtimeSceneId: string): RuntimeSceneRequestResult;
	setCollisionOverlayEnabled(enabled: boolean): RuntimeDiagnosticToggleResult;
	runtimeDiagnostics(): RuntimeDiagnosticsState;
	gameState(): GameHudState;
	setUiCapturingInput(capturing: boolean): void;
	dispose(): void;
};

type ResizableRenderer = RendererPort & {
	setSize?(width: number, height: number, pixelRatio?: number): void;
};

export async function mountGameClient(
	options: GameClientMountOptions,
): Promise<GameClientMount> {
	const three = await loadDefaultThreeRuntime();
	const audio = createOptionalAudioManager(
		options.canvas,
		runtimeSettings.audioMasterVolume,
	);
	const assets = createAssetManager(three, audio);
	const size = options.platform.displaySize(options.canvas);
	const runtimeManifest =
		options.runtimeManifest ?? runtimeSettings.defaultRuntimeSceneManifest;

	if (!runtimeManifest) {
		throw new Error(
			"No level package is installed. Add src/levels or pass a runtime scene manifest to mount the game.",
		);
	}

	const renderProfile = runtimeManifest.renderProfile;
	const renderer = new ThreeRendererAdapter({
		three,
		canvas: options.canvas,
		width: size.width,
		height: size.height,
		pixelRatio: size.pixelRatio,
		renderProfile,
		resolveObject: createThreeAssetObjectResolver({
			assets,
			three,
			fallbackColor: renderProfile.renderer.fallbackMaterialColor,
			createCanvas: createSpriteCanvas,
		}),
	});
	const resize = createRendererResizeHandler(
		options.canvas,
		options.platform,
		renderer,
	);
	const removeResize = options.platform.onResize(resize);
	const input = new BrowserInputAdapter({ target: options.canvas });
	const physics = await createRapierPhysicsAdapter();
	const game = await createMegamealGameRuntime({
		assets,
		renderer,
		input,
		physics,
		...(audio ? { audio } : {}),
		runtimeManifest,
		runtimeSceneManifests: runtimeSettings.runtimeSceneManifests,
		audioContentManifestForRuntimeScene:
			runtimeSettings.audioContentManifestForRuntimeScene,
		...(runtimeSettings.selectedPlayerAvatar
			? { playerAvatar: runtimeSettings.selectedPlayerAvatar }
			: {}),
		...(options.multiplayer ? { multiplayer: options.multiplayer } : {}),
	});

	resize();

	let disposed = false;

	return {
		runtime: game.runtime,
		mobileControls: input,
		threeRenderer: renderer,
		runtimeSceneState: game.runtimeSceneState,
		requestRuntimeScene: game.requestRuntimeScene,
		setCollisionOverlayEnabled: game.setCollisionOverlayEnabled,
		runtimeDiagnostics: game.runtimeDiagnostics,
		gameState: game.gameState,
		setUiCapturingInput(capturing) {
			input.setFocusState({ uiCapturingInput: capturing });
		},
		dispose() {
			if (disposed) {
				return;
			}

			disposed = true;
			removeResize();
			input.dispose();
			void (async () => {
				await game.dispose();
				physics.dispose();
				audio?.dispose();
				renderer.dispose();
			})();
		},
	};
}

function createRendererResizeHandler(
	canvas: HTMLCanvasElement,
	platform: BrowserPlatform,
	renderer: ResizableRenderer,
): () => void {
	return () => {
		const nextSize = platform.displaySize(canvas);
		renderer.setSize?.(nextSize.width, nextSize.height, nextSize.pixelRatio);
	};
}

function createAssetManager(
	three: Awaited<ReturnType<typeof loadDefaultThreeRuntime>>,
	audio?: BrowserAudioManager,
): AssetManager {
	const assets = new AssetManager();
	registerThreeAssetLoaders(assets, {
		three,
		createVideoElement: () => document.createElement("video"),
	});

	if (audio) {
		assets.registerLoader("audio", createBrowserAudioAssetLoader(audio));
		assets.registerDisposer("audio", createBrowserAudioAssetDisposer(audio));
	} else {
		assets.registerLoader("audio", unavailableAudioAssetLoader);
	}

	return assets;
}

function createSpriteCanvas(size: number): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	return canvas;
}

const unavailableAudioAssetLoader: AssetLoader = async (entry) => ({
	kind: "browser:audio-unavailable",
	entry,
});

function createOptionalAudioManager(
	canvas: HTMLCanvasElement,
	masterVolume: number,
): BrowserAudioManager | undefined {
	try {
		const deferred = createDeferredBrowserAudioContext();
		const audio = new BrowserAudioManager({
			context: deferred.context,
			masterVolume,
		});
		const gestureTarget = typeof window !== "undefined" ? window : canvas;
		const markGesture = () => {
			deferred.allowCreation();
			void audio.unlock();
		};
		const opts = { capture: true, passive: true } as const;
		for (const evt of ["pointerdown", "keydown", "touchstart"] as const) {
			gestureTarget.addEventListener(evt, markGesture, opts);
		}
		deferred.onClose(() => {
			for (const evt of ["pointerdown", "keydown", "touchstart"] as const) {
				gestureTarget.removeEventListener(evt, markGesture, opts);
			}
		});
		return audio;
	} catch {
		return undefined;
	}
}

function createDeferredBrowserAudioContext(): {
	readonly context: BrowserAudioContextLike;
	allowCreation(): void;
	onClose(listener: () => void): void;
} {
	const audioGlobal = globalThis as typeof globalThis & {
		AudioContext?: typeof AudioContext;
		webkitAudioContext?: typeof AudioContext;
		OfflineAudioContext?: typeof OfflineAudioContext;
		webkitOfflineAudioContext?: typeof OfflineAudioContext;
	};
	const AudioCtor = audioGlobal.AudioContext ?? audioGlobal.webkitAudioContext;
	const OfflineCtor =
		audioGlobal.OfflineAudioContext ?? audioGlobal.webkitOfflineAudioContext;

	if (!AudioCtor) {
		throw new Error("Web Audio is not available in this environment.");
	}

	let live: AudioContext | undefined;
	let offlineDecoder: OfflineAudioContext | undefined;
	let gestureAllowed = false;
	let closed = false;
	const closeListeners: Array<() => void> = [];

	type VirtualNode = BrowserAudioNodeLike & {
		materialize(ctx: AudioContext): AudioNode;
	};

	const destination: VirtualNode = {
		connect() {
			return undefined;
		},
		disconnect() {},
		materialize(ctx) {
			return ctx.destination;
		},
	};

	const pendingGains = new Set<{
		gainValue: number;
		targets: Set<VirtualNode>;
		liveNode?: GainNode;
	}>();
	const pendingSources = new Set<{
		buffer: BrowserAudioBufferLike | null;
		loop: boolean;
		onended: ((event?: Event) => void) | null;
		targets: Set<VirtualNode>;
		started: boolean;
		stopped: boolean;
		liveNode?: AudioBufferSourceNode;
	}>();

	const materializeAll = (ctx: AudioContext) => {
		for (const g of pendingGains) {
			if (!g.liveNode) {
				g.liveNode = ctx.createGain();
				g.liveNode.gain.setValueAtTime(g.gainValue, ctx.currentTime);
			}
		}
		for (const g of pendingGains) {
			if (!g.liveNode) continue;
			for (const target of g.targets) {
				g.liveNode.connect(target.materialize(ctx));
			}
		}
		for (const s of pendingSources) {
			if (s.stopped || !s.started || !s.loop || !s.buffer || s.liveNode) {
				continue;
			}
			const src = ctx.createBufferSource();
			src.buffer = s.buffer as AudioBuffer;
			src.loop = s.loop;
			src.onended = () => s.onended?.();
			for (const target of s.targets) {
				src.connect(target.materialize(ctx));
			}
			s.liveNode = src;
			src.start(ctx.currentTime);
		}
	};

	const ensureLive = (): AudioContext | undefined => {
		if (closed) return undefined;
		if (live) return live;
		const userActive =
			gestureAllowed ||
			(typeof navigator !== "undefined" &&
				Boolean(
					(
						navigator as Navigator & {
							userActivation?: { isActive?: boolean };
						}
					).userActivation?.isActive,
				));
		if (!userActive) return undefined;
		live = new AudioCtor();
		materializeAll(live);
		return live;
	};

	const context: BrowserAudioContextLike = {
		destination,
		get currentTime() {
			return live?.currentTime ?? 0;
		},
		get state() {
			if (closed) return "closed";
			return live?.state ?? "suspended";
		},
		createGain(): BrowserGainNodeLike {
			const record: {
				gainValue: number;
				targets: Set<VirtualNode>;
				liveNode?: GainNode;
			} = {
				gainValue: 1,
				targets: new Set(),
			};
			if (live) {
				record.liveNode = live.createGain();
			}
			pendingGains.add(record);

			const node: BrowserGainNodeLike & VirtualNode = {
				gain: {
					get value() {
						return record.liveNode?.gain.value ?? record.gainValue;
					},
					set value(v: number) {
						record.gainValue = v;
						if (record.liveNode) {
							record.liveNode.gain.value = v;
						}
					},
					setValueAtTime(v: number, time: number) {
						record.gainValue = v;
						record.liveNode?.gain.setValueAtTime(v, time);
					},
				},
				connect(dest) {
					const target = dest as VirtualNode;
					record.targets.add(target);
					if (
						live &&
						record.liveNode &&
						typeof target.materialize === "function"
					) {
						record.liveNode.connect(target.materialize(live));
					}
					return dest;
				},
				disconnect() {
					record.targets.clear();
					record.liveNode?.disconnect();
					pendingGains.delete(record);
				},
				materialize(ctx) {
					if (!record.liveNode) {
						record.liveNode = ctx.createGain();
						record.liveNode.gain.setValueAtTime(
							record.gainValue,
							ctx.currentTime,
						);
					}
					return record.liveNode;
				},
			};
			return node;
		},
		createBufferSource(): BrowserAudioBufferSourceNodeLike {
			const record: {
				buffer: BrowserAudioBufferLike | null;
				loop: boolean;
				onended: ((event?: Event) => void) | null;
				targets: Set<VirtualNode>;
				started: boolean;
				stopped: boolean;
				liveNode?: AudioBufferSourceNode;
			} = {
				buffer: null,
				loop: false,
				onended: null,
				targets: new Set(),
				started: false,
				stopped: false,
			};
			if (live) {
				record.liveNode = live.createBufferSource();
			}
			pendingSources.add(record);

			const node: BrowserAudioBufferSourceNodeLike & VirtualNode = {
				get buffer() {
					return record.buffer;
				},
				set buffer(b: BrowserAudioBufferLike | null) {
					record.buffer = b;
					if (record.liveNode) {
						record.liveNode.buffer = b as AudioBuffer | null;
					}
				},
				get loop() {
					return record.loop;
				},
				set loop(l: boolean) {
					record.loop = l;
					if (record.liveNode) {
						record.liveNode.loop = l;
					}
				},
				get onended() {
					return record.onended;
				},
				set onended(fn: ((event?: Event) => void) | null) {
					record.onended = fn;
					if (record.liveNode) {
						record.liveNode.onended = fn ? () => fn() : null;
					}
				},
				connect(dest) {
					const target = dest as VirtualNode;
					record.targets.add(target);
					if (
						live &&
						record.liveNode &&
						typeof target.materialize === "function"
					) {
						record.liveNode.connect(target.materialize(live));
					}
					return dest;
				},
				disconnect() {
					record.targets.clear();
					record.liveNode?.disconnect();
					pendingSources.delete(record);
				},
				start(when = 0) {
					record.started = true;
					if (record.liveNode) {
						record.liveNode.start(when);
					} else if (!record.loop) {
						// One-shot SFX triggered before first user gesture drops cleanly
						record.stopped = true;
						pendingSources.delete(record);
						queueMicrotask(() => record.onended?.());
					}
				},
				stop(when = 0) {
					record.stopped = true;
					pendingSources.delete(record);
					try {
						record.liveNode?.stop(when);
					} catch {
						// Node may not have started on live context.
					}
				},
				materialize(ctx) {
					if (!record.liveNode) {
						record.liveNode = ctx.createBufferSource();
					}
					return record.liveNode;
				},
			};
			return node;
		},
		async decodeAudioData(data: ArrayBuffer) {
			if (live) {
				return live.decodeAudioData(data);
			}
			if (OfflineCtor) {
				offlineDecoder ??= new OfflineCtor(2, 1, 44100);
				return offlineDecoder.decodeAudioData(data);
			}
			const ctx = ensureLive() ?? new AudioCtor();
			live ??= ctx;
			return ctx.decodeAudioData(data);
		},
		async resume() {
			const ctx = ensureLive();
			if (ctx && ctx.state !== "running") {
				await ctx.resume();
			}
		},
		async close() {
			if (closed) return;
			closed = true;
			for (const fn of closeListeners.splice(0)) {
				fn();
			}
			pendingGains.clear();
			pendingSources.clear();
			if (live) {
				await live.close();
				live = undefined;
			}
		},
	};

	return {
		context,
		allowCreation() {
			gestureAllowed = true;
		},
		onClose(listener) {
			closeListeners.push(listener);
		},
	};
}
