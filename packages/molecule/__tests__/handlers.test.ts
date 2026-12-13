import { describe, expect, it, vi } from "vite-plus/test";

import { computed } from "../../core/computed";
import { deepSignal } from "../../core/deepSignal";
import { nextTick } from "../../core/nextTick";
import { SignalNode, signal } from "../../core/signal";
import { createScope, onDispose } from "../../core/scope";
import { watch } from "../../core/watch";
import {
	createComputedHandler,
	createDeepSignalHandler,
	createSignalHandler,
} from "../handlers";

describe("createSignalHandler", () => {
	it("shares one source subscription and releases it after the last listener", () => {
		const count = signal(0);
		const read = vi.fn(() => count.value);
		const handler = createSignalHandler({
			get value() {
				return read();
			},
			peek: count.peek.bind(count),
		});
		const listener = vi.fn();
		const stopFirst = handler.subscribe(listener);
		const stopSecond = handler.subscribe(listener);

		read.mockClear();
		count.value = 1;
		expect(read).toHaveBeenCalledTimes(1);
		expect(listener).toHaveBeenCalledTimes(2);

		stopFirst();
		stopFirst();
		count.value = 2;
		expect(listener).toHaveBeenCalledTimes(3);

		stopSecond();
		read.mockClear();
		count.value = 3;
		expect(read).not.toHaveBeenCalled();
		expect(listener).toHaveBeenCalledTimes(3);
	});

	it("returns a current, cached snapshot without a subscription", () => {
		const count = signal(0);
		const handler = createSignalHandler(count);
		const first = handler.getSnapshot();

		count.value = 1;
		const current = handler.getSnapshot();
		expect(current).toEqual({ value: 1, version: 1 });
		expect(first.value).toBe(0);
		expect(handler.getSnapshot()).toBe(current);
	});

	it("notifies even if another observer has already read the new snapshot", () => {
		const count = signal(0);
		const handler = createSignalHandler(count);
		const stopReading = watch(
			count,
			() => {
				expect(handler.getSnapshot().value).toBe(1);
			},
			{ flush: "sync" },
		);
		const listener = vi.fn();
		const stop = handler.subscribe(listener);

		count.value = 1;
		expect(listener).toHaveBeenCalledTimes(1);
		stop();
		stopReading();
	});

	it("starts new listeners at the current snapshot during another observer's update", () => {
		const count = signal(0);
		const handler = createSignalHandler(count);
		const added = vi.fn();
		let stopAdded = () => {};
		const stopReading = watch(
			count,
			(value) => {
				if (value === 1) {
					stopAdded = handler.subscribe(added);
				}
			},
			{ flush: "sync" },
		);
		const listener = vi.fn();
		const stop = handler.subscribe(listener);

		count.value = 1;
		expect(listener).toHaveBeenCalledTimes(1);
		expect(added).not.toHaveBeenCalled();
		count.value = 2;
		expect(added).toHaveBeenCalledTimes(1);
		stop();
		stopReading();
		stopAdded();
	});

	it("delivers the latest snapshot once per listener during a reentrant write", () => {
		const count = signal(0);
		const handler = createSignalHandler(count);
		const first: number[] = [];
		const second: number[] = [];
		const stopFirst = handler.subscribe(() => {
			const value = handler.getSnapshot().value;
			first.push(value);
			if (value === 1) {
				count.value = 2;
			}
		});
		const stopSecond = handler.subscribe(() => {
			second.push(handler.getSnapshot().value);
		});

		count.value = 1;
		expect(first).toEqual([1, 2]);
		expect(second).toEqual([2]);
		stopFirst();
		stopSecond();
	});

	it("skips removed and newly registered listeners during a notification", () => {
		const count = signal(0);
		const handler = createSignalHandler(count);
		const listener = vi.fn();
		const added = vi.fn();
		const stopFirst = handler.subscribe(() => {
			stopSecond();
			stopAdded = handler.subscribe(added);
		});
		const stopSecond = handler.subscribe(listener);
		let stopAdded = () => {};

		count.value = 1;
		expect(listener).not.toHaveBeenCalled();
		expect(added).not.toHaveBeenCalled();
		stopFirst();
		count.value = 2;
		expect(added).toHaveBeenCalledTimes(1);
		stopAdded();
	});

	it("stops tracking if the last listener unsubscribes during a source read", () => {
		const count = signal(0);
		const trailing = new SignalNode(0);
		let stop = () => {};
		const handler = createSignalHandler({
			get value() {
				if (count.value === 1) {
					stop();
				}
				return trailing.value;
			},
			peek: () => trailing.peek(),
		});
		const listener = vi.fn();
		stop = handler.subscribe(listener);
		expect(trailing.subs).toBeDefined();

		count.value = 1;
		expect(trailing.subs).toBeUndefined();
		expect(listener).not.toHaveBeenCalled();
	});

	it("notifies the other listeners before passing on a listener error", () => {
		const count = signal(0);
		const handler = createSignalHandler(count);
		const failure = new Error("listener failed");
		const stopFirst = handler.subscribe(() => {
			throw failure;
		});
		const listener = vi.fn();
		const stopSecond = handler.subscribe(listener);

		expect(() => {
			count.value = 1;
		}).toThrow(failure);
		expect(listener).toHaveBeenCalledTimes(1);
		stopFirst();
		count.value = 2;
		expect(listener).toHaveBeenCalledTimes(2);
		stopSecond();
	});

	it("binds only registrations explicitly passed to scope cleanup", () => {
		const count = signal(0);
		const handler = createSignalHandler(count);
		const scope = createScope();
		const scoped = vi.fn();
		const independent = vi.fn();
		const stop = scope.run(() => {
			onDispose(handler.subscribe(scoped));
			return handler.subscribe(independent);
		});

		scope.dispose();
		count.value = 1;
		expect(scoped).not.toHaveBeenCalled();
		expect(independent).toHaveBeenCalledTimes(1);
		stop();
	});

	it("subscribes and updates snapshots for signals", async () => {
		const count = signal(0);
		const handle = createSignalHandler(count);

		const first = handle.getSnapshot();
		expect(first.value).toBe(0);
		expect(first.version).toBe(0);

		const listener = vi.fn(() => {
			handle.getSnapshot();
		});
		const unsubscribe = handle.subscribe(listener);

		count.value = 1;
		expect(listener).toHaveBeenCalledTimes(1);
		const updated = handle.getSnapshot();
		expect(updated.value).toBe(1);
		expect(updated.version).toBe(1);

		unsubscribe();
		count.value = 2;
		expect(listener).toHaveBeenCalledTimes(1);
	});
});

describe("createComputedHandler", () => {
	it("tracks computed values", async () => {
		const base = signal(2);
		const doubled = computed(() => base.value * 2);
		const handle = createComputedHandler(doubled);

		const snapshots: Array<{ value: number; version: number }> = [];
		const unsubscribe = handle.subscribe(() => {
			snapshots.push(handle.getSnapshot());
		});

		base.value = 3;
		expect(snapshots).toEqual([{ value: 6, version: 1 }]);

		base.value = 5;
		expect(snapshots).toEqual([
			{ value: 6, version: 1 },
			{ value: 10, version: 2 },
		]);

		unsubscribe();
	});
});

describe("createDeepSignalHandler", () => {
	it("tracks deep signal changes without cloning", async () => {
		const state = deepSignal({ nested: { count: 0 } });
		const handle = createDeepSignalHandler(state);
		const first = handle.getSnapshot();
		expect(first.value).toBe(state);
		expect(first.version).toBe(0);

		const snapshots: Array<{
			value: { nested: { count: number } };
			version: number;
		}> = [];

		const unsubscribe = handle.subscribe(() => {
			snapshots.push(handle.getSnapshot());
		});

		state.nested.count = 1;
		await nextTick();
		state.nested.count = 2;
		await nextTick();

		expect(snapshots).toHaveLength(2);
		expect(snapshots[0].value).toBe(state);
		expect(snapshots[1].value).toBe(state);
		expect(snapshots.map((snapshot) => snapshot.version)).toEqual([1, 2]);
		expect(state.nested.count).toBe(2);

		unsubscribe();
	});
});
