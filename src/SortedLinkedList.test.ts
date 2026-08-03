import { describe, expect, it } from 'vitest';
import { SortedLinkedList, type Comparator } from './SortedLinkedList.js';

function elements<T>(list: SortedLinkedList<T>): T[] {
    return [...list].map(({element}) => element);
}

describe('SortedLinkedList', () => {
    describe('construction and boundaries', () => {
        it('starts empty', () => {
            const list = new SortedLinkedList<number>();

            expect(list.size).toBe(0);
            expect(list.isEmpty).toBe(true);
            expect(list.showHead()).toBeUndefined();
            expect(list.showTail()).toBeUndefined();
            expect([...list]).toEqual([]);
        });

        it('keeps primitive values in ascending order with the default comparator', () => {
            const list = new SortedLinkedList<number>();

            [5, -2, 3, 3, 1, 8, 0].forEach(value => list.insert(value));

            expect(elements(list)).toEqual([-2, 0, 1, 3, 3, 5, 8]);
            expect(list.showHead()).toBe(-2);
            expect(list.showTail()).toBe(8);
            expect(list.size).toBe(7);
            expect(list.isEmpty).toBe(false);
        });

        it('uses a custom comparator for object values', () => {
            interface RankedItem {
                name: string;
                rank: number;
            }

            const comparator: Comparator<RankedItem> = (a, b) => b.rank - a.rank;
            const list = new SortedLinkedList(comparator);
            const low = {name: 'low', rank: 1};
            const high = {name: 'high', rank: 10};
            const medium = {name: 'medium', rank: 5};

            list.insert(low);
            list.insert(high);
            list.insert(medium);

            expect(elements(list)).toEqual([high, medium, low]);
        });

        it('preserves insertion order for equivalent values', () => {
            interface RankedItem {
                name: string;
                rank: number;
            }

            const list = new SortedLinkedList<RankedItem>((a, b) => a.rank - b.rank);
            const firstEquivalent = {name: 'first equivalent', rank: 5};
            const higher = {name: 'higher', rank: 10};
            const lower = {name: 'lower', rank: 0};
            const secondEquivalent = {name: 'second equivalent', rank: 5};

            list.insert(firstEquivalent);
            list.insert(higher);
            list.insert(lower);
            list.insert(secondEquivalent);

            expect(elements(list)).toEqual([lower, firstEquivalent, secondEquivalent, higher]);
        });

        it('inserts values at the head, tail, and middle without losing boundaries', () => {
            const list = new SortedLinkedList<number>();

            list.insert(20);
            expect([list.showHead(), list.showTail()]).toEqual([20, 20]);

            list.insert(10);
            expect([list.showHead(), list.showTail()]).toEqual([10, 20]);

            list.insert(30);
            expect([list.showHead(), list.showTail()]).toEqual([10, 30]);

            list.insert(25);
            expect(elements(list)).toEqual([10, 20, 25, 30]);
        });

        it('returns boundary entries when requested without changing the list', () => {
            const list = new SortedLinkedList<number>();
            const tailId = list.insert(20);
            const headId = list.insert(10);

            expect(list.showHead({returnEntry: true})).toEqual({element: 10, nodeId: headId});
            expect(list.showTail({returnEntry: true})).toEqual({element: 20, nodeId: tailId});
            expect(list.size).toBe(2);
            expect(elements(list)).toEqual([10, 20]);
        });

        it('remains unchanged and usable when the comparator throws during insertion', () => {
            interface Interval {
                name: string;
                start: number;
                end: number;
            }

            const list = new SortedLinkedList<Interval>((a, b) => {
                if (a.end <= b.start) {
                    return -1;
                }
                if (b.end <= a.start) {
                    return 1;
                }
                throw new Error('Intervals overlap');
            });
            const first = {name: 'first', start: 0, end: 10};
            const middle = {name: 'middle', start: 20, end: 30};
            const last = {name: 'last', start: 40, end: 50};

            list.insert(first);
            list.insert(middle);
            const lastInitialNodeId = list.insert(last);

            expect(() => {
                list.insert({name: 'overlapping', start: 25, end: 35});
            }).toThrow('Intervals overlap');

            expect(elements(list)).toEqual([first, middle, last]);
            expect(list.size).toBe(3);
            expect(list.showHead()).toBe(first);
            expect(list.showTail()).toBe(last);

            const following = {name: 'following', start: 30, end: 40};
            const followingNodeId = list.insert(following);

            expect(followingNodeId).toBeGreaterThan(lastInitialNodeId);
            expect(elements(list)).toEqual([first, middle, following, last]);
        });

        it('rejects an unordered comparator result during middle insertion without changing the list', () => {
            interface RankedItem {
                rank: number;
            }

            const invalidItem = {rank: 15};
            const list = new SortedLinkedList<RankedItem>((a, b) => {
                if (a === invalidItem && b.rank === 20) {
                    return Number.NaN;
                }
                return a.rank - b.rank;
            });
            const low = {rank: 10};
            const middle = {rank: 20};
            const high = {rank: 30};

            list.insert(low);
            list.insert(high);
            list.insert(middle);

            expect(() => list.insert(invalidItem)).toThrowError(
                new TypeError('SortedLinkedList comparator returned an unordered result during middle insertion.'),
            );
            expect(elements(list)).toEqual([low, middle, high]);
            expect(list.size).toBe(3);

            const following = {rank: 25};
            list.insert(following);

            expect(elements(list)).toEqual([low, middle, following, high]);
        });
    });

    describe('node identifiers', () => {
        it('returns identifiers in insertion order independently of sorted position', () => {
            const list = new SortedLinkedList<number>();

            const firstId = list.insert(30);
            const secondId = list.insert(10);
            const thirdId = list.insert(20);

            expect([firstId, secondId, thirdId]).toEqual([1, 2, 3]);
            expect([...list]).toEqual([
                {element: 10, nodeId: secondId},
                {element: 20, nodeId: thirdId},
                {element: 30, nodeId: firstId},
            ]);
        });

        it('does not reuse identifiers after clear', () => {
            const list = new SortedLinkedList<number>();
            const obsoleteId = list.insert(10);

            list.clear();
            const newId = list.insert(20);

            expect(newId).toBeGreaterThan(obsoleteId);
            expect(list.extractById(obsoleteId)).toBeUndefined();
            expect(elements(list)).toEqual([20]);
        });
    });

    describe('extraction', () => {
        it('returns the head element by default and the entry when requested', () => {
            const list = new SortedLinkedList<number>();
            list.insert(20);
            const headId = list.insert(10);

            expect(list.extractHead({returnEntry: true})).toEqual({element: 10, nodeId: headId});
            expect(list.showHead()).toBe(20);
            expect(list.showTail()).toBe(20);
            expect(list.size).toBe(1);

            expect(list.extractHead()).toBe(20);
            expect(list.extractHead()).toBeUndefined();
            expect(list.isEmpty).toBe(true);
        });

        it('returns the tail element by default and the entry when requested', () => {
            const list = new SortedLinkedList<number>();
            list.insert(10);
            const tailId = list.insert(20);

            expect(list.extractTail({returnEntry: true})).toEqual({element: 20, nodeId: tailId});
            expect(list.showHead()).toBe(10);
            expect(list.showTail()).toBe(10);
            expect(list.size).toBe(1);

            expect(list.extractTail()).toBe(10);
            expect(list.extractTail()).toBeUndefined();
            expect(list.isEmpty).toBe(true);
        });

        it('extracts head, tail, middle, and only elements by identifier', () => {
            const list = new SortedLinkedList<number>();
            const middleId = list.insert(20);
            const headId = list.insert(10);
            const tailId = list.insert(30);
            const secondMiddleId = list.insert(25);

            expect(list.extractById(middleId)).toBe(20);
            expect(elements(list)).toEqual([10, 25, 30]);
            expect(list.extractById(headId)).toBe(10);
            expect(list.extractById(tailId)).toBe(30);
            expect(list.extractById(secondMiddleId)).toBe(25);
            expect(list.isEmpty).toBe(true);
        });

        it('returns undefined for unknown and already extracted identifiers', () => {
            const list = new SortedLinkedList<number>();
            const nodeId = list.insert(10);

            expect(list.extractById(999)).toBeUndefined();
            expect(list.extractById(nodeId)).toBe(10);
            expect(list.extractById(nodeId)).toBeUndefined();
            expect(list.size).toBe(0);
        });

        it('continues inserting correctly after the most recently inserted node is extracted', () => {
            const list = new SortedLinkedList<number>();
            list.insert(10);
            list.insert(30);
            const lastInsertedId = list.insert(20);

            list.extractById(lastInsertedId);
            list.insert(25);
            list.insert(15);

            expect(elements(list)).toEqual([10, 15, 25, 30]);
        });
    });

    describe('clear', () => {
        it('removes every element and allows subsequent insertion', () => {
            const list = new SortedLinkedList<number>();
            [3, 1, 2].forEach(value => list.insert(value));

            list.clear();

            expect(list.size).toBe(0);
            expect(list.isEmpty).toBe(true);
            expect(list.showHead()).toBeUndefined();
            expect(list.showTail()).toBeUndefined();
            expect([...list]).toEqual([]);

            list.insert(4);
            expect(elements(list)).toEqual([4]);
        });

        it('can clear an already empty list', () => {
            const list = new SortedLinkedList<number>();

            list.clear();

            expect(list.size).toBe(0);
            expect(list.isEmpty).toBe(true);
        });
    });

    describe('iteration', () => {
        it('passes elements and node identifiers to forEach in sorted order', () => {
            const list = new SortedLinkedList<number>();
            const id20 = list.insert(20);
            const id10 = list.insert(10);
            const id30 = list.insert(30);
            const visited: Array<{element: number; nodeId: number}> = [];

            list.forEach((element, nodeId) => {
                visited.push({element, nodeId});
            });

            expect(visited).toEqual([
                {element: 10, nodeId: id10},
                {element: 20, nodeId: id20},
                {element: 30, nodeId: id30},
            ]);
        });

        it('stops forEach only when the callback returns false', () => {
            const list = new SortedLinkedList<number>();
            [1, 2, 3, 4].forEach(value => list.insert(value));
            const visited: number[] = [];

            list.forEach(element => {
                visited.push(element);
                return element === 2 ? false : undefined;
            });

            expect(visited).toEqual([1, 2]);
        });

        it('continues forEach traversal after the current entry is extracted', () => {
            const list = new SortedLinkedList<number>();
            [1, 2, 3, 4, 5].forEach(value => list.insert(value));
            const visited: number[] = [];

            list.forEach((element, nodeId) => {
                visited.push(element);
                if (element % 2 === 0) {
                    list.extractById(nodeId);
                }
            });

            expect(visited).toEqual([1, 2, 3, 4, 5]);
            expect(elements(list)).toEqual([1, 3, 5]);
        });

        it('iterates from head to tail and exposes stable node identifiers', () => {
            const list = new SortedLinkedList<string>();
            const idB = list.insert('b');
            const idA = list.insert('a');

            expect([...list]).toEqual([
                {element: 'a', nodeId: idA},
                {element: 'b', nodeId: idB},
            ]);
        });

        it('continues iterator traversal after the current entry is extracted', () => {
            const list = new SortedLinkedList<number>();
            [1, 2, 3, 4, 5].forEach(value => list.insert(value));
            const visited: number[] = [];

            for (const {element, nodeId} of list) {
                visited.push(element);
                if (element % 2 === 0) {
                    list.extractById(nodeId);
                }
            }

            expect(visited).toEqual([1, 2, 3, 4, 5]);
            expect(elements(list)).toEqual([1, 3, 5]);
        });
    });

    it('matches a reference collection through deterministic random insertions and removals', () => {
        interface Item {
            order: number;
            value: number;
        }

        const comparator: Comparator<Item> = (a, b) => a.value - b.value || a.order - b.order;
        const list = new SortedLinkedList(comparator);
        const liveItems = new Map<number, Item>();
        let randomState = 0x12345678;
        let insertionOrder = 0;

        const random = (): number => {
            randomState = (randomState * 1_664_525 + 1_013_904_223) >>> 0;
            return randomState / 0x1_0000_0000;
        };

        for (let step = 0; step < 400; step++) {
            if (liveItems.size === 0 || random() < 0.65) {
                const item = {order: insertionOrder++, value: Math.floor(random() * 101) - 50};
                const nodeId = list.insert(item);
                liveItems.set(nodeId, item);
            } else {
                const liveIds = [...liveItems.keys()];
                const nodeId = liveIds[Math.floor(random() * liveIds.length)]!;
                const item = liveItems.get(nodeId)!;

                expect(list.extractById(nodeId)).toBe(item);
                liveItems.delete(nodeId);
            }

            const expected = [...liveItems.values()].sort(comparator);
            expect(elements(list)).toEqual(expected);
            expect(list.size).toBe(expected.length);
            expect(list.isEmpty).toBe(expected.length === 0);
            expect(list.showHead()).toBe(expected[0]);
            expect(list.showTail()).toBe(expected.at(-1));
        }
    });
});
