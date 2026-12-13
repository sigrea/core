import { Effect, untracked } from "../core/reactivity";

import type { Computed } from "../core/computed";
import { type DeepSignal, trackDeepSignalVersion } from "../core/deepSignal";
import type { Signal } from "../core/signal";

type Listener = () => void;

export interface Snapshot<T> {
	readonly value: T;
	readonly version: number;
}

export interface SnapshotHandler<T> {
	getSnapshot(): Snapshot<T>;
	/** Starts an immediate subscription that lasts until the returned function is called. */
	subscribe(listener: Listener): () => void;
}

interface Subscription {
	listener: Listener;
	version: number;
}

function createHandler<Key, T>(
	read: () => Key,
	valueOf: (key: Key) => T,
): SnapshotHandler<T> {
	let key = untracked(read);
	let snapshot: Snapshot<T> = { value: valueOf(key), version: 0 };
	const subscriptions = new Set<Subscription>();
	let observer: Effect<Key> | undefined;
	let notifying = false;

	function updateSnapshot(next: Key): void {
		if (!Object.is(key, next)) {
			key = next;
			snapshot = {
				value: valueOf(next),
				version: snapshot.version + 1,
			};
		}
	}

	function getSnapshot(): Snapshot<T> {
		updateSnapshot(untracked(read));
		return snapshot;
	}

	function notify(): void {
		if (notifying) {
			return;
		}
		notifying = true;
		let errors: unknown[] | undefined;
		try {
			let version: number;
			do {
				version = snapshot.version;
				for (const subscription of subscriptions) {
					if (subscription.version === snapshot.version) {
						continue;
					}
					subscription.version = snapshot.version;
					try {
						subscription.listener();
					} catch (error) {
						(errors ??= []).push(error);
					}
				}
			} while (snapshot.version !== version);
		} finally {
			notifying = false;
		}
		if (errors?.length === 1) {
			throw errors[0];
		}
		if (errors !== undefined) {
			throw new AggregateError(errors, "Snapshot listeners failed.");
		}
	}

	function startObserver(): void {
		const effect = new Effect(read);
		effect.scheduler = () => {
			if (observer !== effect || !effect.shouldUpdate) {
				return;
			}
			// Checking a computed can run its getter and unsubscribe the last listener.
			if (observer !== effect) {
				return;
			}
			let next: Key;
			try {
				next = effect.run();
			} finally {
				if (observer !== effect) {
					effect.stop();
				}
			}
			if (observer !== effect) {
				return;
			}
			updateSnapshot(next);
			notify();
		};
		try {
			updateSnapshot(effect.run());
		} catch (error) {
			effect.stop();
			throw error;
		}
		if (observer === undefined) {
			observer = effect;
		} else {
			effect.stop();
		}
	}

	function subscribe(listener: Listener): () => void {
		if (observer !== undefined) {
			getSnapshot();
		}
		if (observer === undefined) {
			startObserver();
		}
		const subscription = { listener, version: snapshot.version };
		subscriptions.add(subscription);
		return () => {
			if (subscriptions.delete(subscription) && subscriptions.size === 0) {
				const effect = observer;
				observer = undefined;
				effect?.stop();
			}
		};
	}

	return { getSnapshot, subscribe };
}

export function createSignalHandler<T>(source: Signal<T>): SnapshotHandler<T> {
	return createHandler(
		() => source.value,
		(value) => value,
	);
}

export function createComputedHandler<T>(
	source: Computed<T>,
): SnapshotHandler<T> {
	return createSignalHandler(source);
}

export function createDeepSignalHandler<T extends object>(
	source: DeepSignal<T>,
): SnapshotHandler<T> {
	return createHandler(
		() => trackDeepSignalVersion(source, false),
		() => source as T,
	);
}
