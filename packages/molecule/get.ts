import { Effect, untracked } from "../core/reactivity";
import { onDispose } from "../core/scope";
import {
	getActiveMoleculeMetadata,
	getMoleculeMetadata,
	linkChildMolecule,
	updateMoleculeProps,
} from "./internals";
import { snapshotMoleculeProps } from "./props";
import type {
	MoleculeFactory,
	MoleculeGetArgs,
	MoleculeInstance,
	MoleculePropsGetter,
	MoleculePropsInput,
} from "./types";

const GET_OUTSIDE_SETUP_MESSAGE =
	"get(...) can only be called synchronously during molecule setup.";
const INVALID_MOLECULE_FACTORY_MESSAGE =
	"get(...) expects a molecule factory returned by molecule().";

export function get<
	TReturn extends object,
	TProps extends MoleculePropsInput = void,
>(
	childFactory: MoleculeFactory<TReturn, TProps>,
	...args: MoleculeGetArgs<TProps>
): MoleculeInstance<TReturn, TProps> {
	const parentMetadata = getActiveMoleculeMetadata();
	if (parentMetadata === undefined) {
		throw new Error(GET_OUTSIDE_SETUP_MESSAGE);
	}

	if (typeof childFactory !== "function") {
		throw new TypeError(INVALID_MOLECULE_FACTORY_MESSAGE);
	}

	const props = args[0];
	const readProps = isPropsGetter<TProps>(props)
		? () => snapshotMoleculeProps(props())
		: undefined;
	const child =
		readProps === undefined
			? childFactory(...(args as Parameters<typeof childFactory>))
			: untracked(() =>
					childFactory(
						...([readProps()] as unknown as Parameters<typeof childFactory>),
					),
				);
	const childMetadata = getMoleculeMetadata(child);

	if (childMetadata === undefined) {
		throw new TypeError(INVALID_MOLECULE_FACTORY_MESSAGE);
	}

	linkChildMolecule(parentMetadata, childMetadata);
	if (readProps !== undefined) {
		childMetadata.startPropsSync = (mountScope) => {
			const effect = new Effect(readProps);
			onDispose(() => effect.stop(), mountScope);

			const sync = () => {
				if (mountScope.isDisposed) return;

				let nextProps;
				try {
					nextProps = effect.run();
				} finally {
					// A getter can unmount and then read more dependencies before returning.
					if (mountScope.isDisposed) effect.stop();
				}
				if (!mountScope.isDisposed) updateMoleculeProps(child, nextProps);
			};
			effect.scheduler = sync;
			sync();
		};
	}
	return child;
}

function isPropsGetter<TProps extends MoleculePropsInput>(
	value: unknown,
): value is MoleculePropsGetter<TProps> {
	return typeof value === "function";
}
