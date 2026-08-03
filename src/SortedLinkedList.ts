export type SortedLinkedListNodeId = number;

export interface SortedLinkedListEntry<E> {
    readonly element: E;
    readonly nodeId: SortedLinkedListNodeId;
}

interface ChainNode<T> {
    id: SortedLinkedListNodeId;
    element: T;
    previous?: ChainNode<T>;
    next?: ChainNode<T>;
}

interface ListBoundaries<T> {
    head: ChainNode<T>;
    tail: ChainNode<T>;
}

/**
 * Defines the total ordering used by the list.
 *
 * A negative result places `a` before `b`, a positive result places it after
 * `b`, and zero marks the values as equivalent. The comparator must be
 * consistent for stored elements and must not return `NaN`.
 */
export interface Comparator<E> {
    (a: E, b: E): number;
}

/** Default comparator based on JavaScript relational operators. */
// JavaScript relational operators intentionally accept values of any runtime type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rawValuesComparator: Comparator<any> = (a, b) => {
    switch (true) {
        case a > b:
            return +1;
        case a < b:
            return -1;
        default:
            return 0;
    }
};

/**
 * A doubly linked list that maintains comparator-defined order and preserves
 * insertion order among equivalent elements.
 */
export class SortedLinkedList<E> {
    /** Live nodes indexed by ID in insertion order. */
    private readonly nodes = new Map<SortedLinkedListNodeId, ChainNode<E>>();
    private lastIssuedNodeId: SortedLinkedListNodeId = 0;
    /** ID of the most recent successful insertion; it may refer to a removed node. */
    private lastInsertedNodeId?: SortedLinkedListNodeId;

    private boundaries?: ListBoundaries<E>;

    get size(): number {
        return this.nodes.size;
    }

    /**
     * Indicates whether the list is empty
     */
    get isEmpty(): boolean {
        return this.boundaries === undefined;
    }

    private readonly comparator: Comparator<E>;

    /** Creates an empty list with the default comparator. */
    constructor();
    /** Creates an empty list with a custom comparator. */
    constructor(elementsComparator: Comparator<E>);
    constructor(elementsComparator?: Comparator<E>) {
        if (elementsComparator === undefined) {
            elementsComparator = rawValuesComparator;
        }

        this.comparator = elementsComparator;
    }

    // region insert

    /**
     * Inserts an element in sorted order and returns its node ID.
     *
     * Comparator-equivalent elements retain insertion order. Node IDs are
     * monotonically increasing and are not reused after extraction or `clear()`.
     * An unsuccessful insertion may therefore leave a gap in the ID sequence.
     */
    insert(element: E): SortedLinkedListNodeId {
        const nodeId = ++this.lastIssuedNodeId;
        const newNode: ChainNode<E> = {
            id: nodeId,
            element,
        };

        this.insertNode(newNode);
        this.nodes.set(nodeId, newNode);
        this.lastInsertedNodeId = nodeId;

        return nodeId;
    }

    private insertNode(newNode: ChainNode<E>): void {
        const boundaries = this.boundaries;

        // Insert into an empty list.
        if (boundaries === undefined) {
            this.boundaries = {head: newNode, tail: newNode};
            return;
        }

        // Insert before the current head.
        if (this.comparator(newNode.element, boundaries.head.element) < 0) {
            newNode.next = boundaries.head;
            boundaries.head.previous = newNode;
            boundaries.head = newNode;
            return;
        }

        // Insert after the current tail.
        if (this.comparator(newNode.element, boundaries.tail.element) >= 0) {
            newNode.previous = boundaries.tail;
            boundaries.tail.next = newNode;
            boundaries.tail = newNode;
            return;
        }

        // Insert between existing nodes. Start the search from the most recently
        // inserted live node when available.
        const lastInsertedNode = this.lastInsertedNodeId === undefined
            ? undefined
            : this.nodes.get(this.lastInsertedNodeId);
        const insertionAnchor = lastInsertedNode ?? boundaries.head;
        const newVsAnchor = this.comparator(newNode.element, insertionAnchor.element);
        if (Number.isNaN(newVsAnchor)) {
            throw new TypeError('SortedLinkedList comparator returned an unordered result during middle insertion.');
        }

        let previousNode: ChainNode<E>;
        let nextNode: ChainNode<E>;

        if (insertionAnchor.previous === undefined || newVsAnchor >= 0) {
            // Find the insertion point by moving toward the tail.
            previousNode = insertionAnchor;
            const next = insertionAnchor.next;
            if (next === undefined) {
                throw new TypeError('SortedLinkedList comparator is inconsistent with forward middle insertion.');
            }
            nextNode = next;

            while (this.comparator(newNode.element, nextNode.element) >= 0) {
                const followingNode = nextNode.next;
                if (followingNode === undefined) {
                    throw new TypeError('SortedLinkedList comparator is inconsistent with forward middle insertion.');
                }
                previousNode = nextNode;
                nextNode = followingNode;
            }
        } else {
            // Find the insertion point by moving toward the head.
            nextNode = insertionAnchor;
            const previous = insertionAnchor.previous;
            if (previous === undefined) {
                throw new TypeError('SortedLinkedList comparator is inconsistent with backward middle insertion.');
            }
            previousNode = previous;

            while (this.comparator(newNode.element, previousNode.element) < 0) {
                const precedingNode = previousNode.previous;
                if (precedingNode === undefined) {
                    throw new TypeError('SortedLinkedList comparator is inconsistent with backward middle insertion.');
                }
                nextNode = previousNode;
                previousNode = precedingNode;
            }
        }

        this.linkBetween(newNode, previousNode, nextNode);
    }

    private linkBetween(newNode: ChainNode<E>, previousNode: ChainNode<E>, nextNode: ChainNode<E>): void {
        previousNode.next = newNode;
        newNode.previous = previousNode;
        newNode.next = nextNode;
        nextNode.previous = newNode;
    }

    // endregion

    /** Returns the head element. */
    showHead(): E | undefined;
    /** Returns the head entry when requested. */
    showHead(options: {returnEntry: true}): SortedLinkedListEntry<E> | undefined;
    showHead(options?: {returnEntry?: true}): SortedLinkedListEntry<E> | E | undefined {
        const head = this.boundaries?.head;
        if (head === undefined) {
            return undefined;
        }

        return options?.returnEntry
            ? {element: head.element, nodeId: head.id}
            : head.element;
    }

    /** Returns the tail element. */
    showTail(): E | undefined;
    /** Returns the tail entry when requested. */
    showTail(options: {returnEntry: true}): SortedLinkedListEntry<E> | undefined;
    showTail(options?: {returnEntry?: true}): SortedLinkedListEntry<E> | E | undefined {
        const tail = this.boundaries?.tail;
        if (tail === undefined) {
            return undefined;
        }

        return options?.returnEntry
            ? {element: tail.element, nodeId: tail.id}
            : tail.element;
    }

    /** Detaches the head and returns its element. */
    extractHead(): E | undefined;
    /** Detaches the head and returns the entry when requested. */
    extractHead(options: {returnEntry: true}): SortedLinkedListEntry<E> | undefined;
    extractHead(options?: {returnEntry?: true}): SortedLinkedListEntry<E> | E | undefined {
        const boundaries = this.boundaries;
        if (boundaries === undefined) {
            return undefined;
        }

        const entry = this.detachNode(boundaries.head);
        return options?.returnEntry ? entry : entry.element;
    }

    /** Detaches the tail and returns its element. */
    extractTail(): E | undefined;
    /** Detaches the tail and returns the entry when requested. */
    extractTail(options: {returnEntry: true}): SortedLinkedListEntry<E> | undefined;
    extractTail(options?: {returnEntry?: true}): SortedLinkedListEntry<E> | E | undefined {
        const boundaries = this.boundaries;
        if (boundaries === undefined) {
            return undefined;
        }

        const entry = this.detachNode(boundaries.tail);
        return options?.returnEntry ? entry : entry.element;
    }

    /** Extracts and returns the element of a live node identified by ID. */
    extractById(nodeId: SortedLinkedListNodeId): E | undefined {
        const node = this.nodes.get(nodeId);
        return node === undefined ? undefined : this.detachNode(node).element;
    }

    /** Detaches a live node from the list. */
    private detachNode(node: ChainNode<E>): SortedLinkedListEntry<E> {
        const boundaries = this.boundaries;
        if (boundaries === undefined) {
            throw new TypeError(`Cannot detach a node from an empty SortedLinkedList.`);
        }

        const previous = node.previous;
        const next = node.next;

        if (previous === undefined) {
            if (next === undefined) {
                this.boundaries = undefined;
            } else {
                boundaries.head = next;
            }
        } else {
            previous.next = next;
        }

        if (next === undefined) {
            if (previous !== undefined) {
                boundaries.tail = previous;
            }
        } else {
            next.previous = previous;
        }

        this.nodes.delete(node.id);

        return {
            element: node.element,
            nodeId: node.id,
        };
    }

    /**
     * Removes all entries without resetting the monotonic node ID sequence.
     * Existing iterators can continue over their retained detached chain.
     */
    clear(): void {
        this.boundaries = undefined;
        this.nodes.clear();
    }

    /**
     * Visits entries synchronously in sorted order. Returning `false` stops the
     * traversal.
     */
    forEach(callback: (element: E, nodeId: SortedLinkedListNodeId) => void | boolean): void {
        let node: ChainNode<E> | undefined = this.boundaries?.head;
        while (node !== undefined) {
            const element: E = node.element;
            const result = callback(element, node.id);
            if (result === false) {
                return;
            }
            node = node.next;
        }
    }

    /**
     * Iterates over entries in sorted order.
     */
    * [Symbol.iterator](): Generator<SortedLinkedListEntry<E>> {
        let node: ChainNode<E> | undefined = this.boundaries?.head;
        while (node !== undefined) {
            const element: E = node.element;
            yield {element: element, nodeId: node.id};
            node = node.next;
        }
    }
}
