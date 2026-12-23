import test from "node:test";
import assert from "node:assert/strict";
import {
  AVLTree, BinaryHeap, BinarySearchTree, ChainedHashTable, CircularLinkedList,
  DoublyLinkedList, LinkedStack, PriorityQueue, Queue, QueueUsingStacks,
  RedBlackTree, SinglyLinkedList, StackUsingQueues, analyzeDsa,
  compareTraffic, findTrafficIntersection, heapSort, isBalanced, maxTrafficStreak,
  mergeTrafficRecords, nextGreater, nextSmaller, optimizeRoutes, signalDuration,
  signalPlanFor, slidingWindow, treeTraversals, treeViews, validateBST
} from "./algorithms.js";

test("hashing handles separate-chained collisions and supports replacement/deletion", () => {
  const table = new ChainedHashTable(1);
  table.set("CAR-1", { owner: "A" }); table.set("CAR-2", { owner: "B" });
  assert.equal(table.get("CAR-2").owner, "B");
  table.set("CAR-1", { owner: "C" });
  assert.equal(table.get("CAR-1").owner, "C");
  assert.equal(table.delete("CAR-1"), true);
  assert.equal(table.get("CAR-2").owner, "B");
});

test("linked lists reverse, traverse both ways, rotate, and find cycles", () => {
  const singly = new SinglyLinkedList(); singly.append(1); singly.append(2); singly.append(3);
  assert.deepEqual(singly.reverse().toArray(), [3, 2, 1]);
  assert.equal(singly.hasCycle(), false);
  singly.head.next.next.next = singly.head;
  assert.equal(singly.hasCycle(), true);
  const doubly = new DoublyLinkedList(); doubly.append("a"); doubly.append("b");
  assert.deepEqual(doubly.toArray(true), ["b", "a"]);
  const circle = new CircularLinkedList(["NS", "EW"]);
  assert.deepEqual([circle.next(), circle.next(), circle.next()], ["NS", "EW", "NS"]);
});

test("linked stacks, queue adaptors, and priority heap return expected order", () => {
  const stack = new LinkedStack(); stack.push("previous"); stack.push("latest");
  assert.equal(stack.peek(), "latest"); assert.equal(stack.pop(), "latest"); assert.equal(stack.pop(), "previous");
  const queue = new Queue(); queue.enqueue(1); queue.enqueue(2); assert.equal(queue.dequeue(), 1);
  const stackByQueue = new StackUsingQueues(); stackByQueue.push(1); stackByQueue.push(2); assert.equal(stackByQueue.pop(), 2);
  const queueByStack = new QueueUsingStacks(); queueByStack.enqueue(1); queueByStack.enqueue(2); assert.equal(queueByStack.dequeue(), 1);
  const priority = new PriorityQueue(); priority.enqueue("normal", 1); priority.enqueue("ambulance", 100); assert.equal(priority.dequeue(), "ambulance");
});

test("heaps, BST validation/deletion, AVL rotations, and red-black deletion work", () => {
  const minHeap = new BinaryHeap(); [8, 2, 5].forEach((value) => minHeap.push(value));
  assert.deepEqual([minHeap.pop(), minHeap.pop(), minHeap.pop()], [2, 5, 8]);
  const maxHeap = new BinaryHeap((a, b) => b - a); [8, 2, 5].forEach((value) => maxHeap.push(value));
  assert.equal(maxHeap.pop(), 8);
  const bst = new BinarySearchTree(); [8, 3, 10, 6, 4, 7].forEach((value) => bst.insert(value));
  assert.equal(validateBST(bst.root), true); bst.delete(3); assert.equal(bst.search(3), null); assert.equal(validateBST(bst.root), true);
  const avl = new AVLTree(); [30, 20, 10, 25, 28, 27].forEach((value) => avl.insert(value));
  assert.equal(avl.search(10), 10); assert.ok(Math.abs(avl.height(avl.root.left) - avl.height(avl.root.right)) <= 1);
  const rb = new RedBlackTree(); [41, 38, 31, 12, 19, 8, 50, 60].forEach((value) => rb.insert(value));
  rb.delete(19); rb.delete(41);
  assert.equal(rb.find(19), rb.nil); assert.equal(rb.find(50).value, 50); assert.equal(rb.root.color, "BLACK");
});

test("signal phase planner prohibits crossing green and adapts duration to density", () => {
  const northSouth = signalPlanFor("NS", "north");
  assert.deepEqual(northSouth.filter((signal) => signal.status === "green").map((signal) => signal.direction), ["north", "south"]);
  assert.equal(northSouth.find((signal) => signal.direction === "north").emergencyPriority, true);
  assert.ok(northSouth.filter((signal) => signal.direction === "east" || signal.direction === "west").every((signal) => signal.status === "red"));
  assert.equal(signalPlanFor("EW").filter((signal) => signal.status === "green").length, 2);
  assert.deepEqual(["low", "medium", "high"].map(signalDuration), [15, 30, 45]);
  assert.throws(() => signalPlanFor("NE"), /phase must be/);
});

test("route optimizer chooses the fastest congestion-weighted path", () => {
  const nodes = [
    { code: "A", trafficLevel: "low", averageWaitSeconds: 0, roads: [{ to: "B", name: "short congested", distanceKm: .5, speedLimitKph: 40 }, { to: "C", name: "clear road", distanceKm: .6, speedLimitKph: 40 }] },
    { code: "B", trafficLevel: "high", averageWaitSeconds: 90, roads: [{ to: "D", name: "B-D", distanceKm: .5, speedLimitKph: 40 }] },
    { code: "C", trafficLevel: "low", averageWaitSeconds: 0, roads: [{ to: "D", name: "C-D", distanceKm: .5, speedLimitKph: 40 }] },
    { code: "D", trafficLevel: "low", averageWaitSeconds: 0, roads: [] }
  ];
  const options = optimizeRoutes(nodes, "A", "D");
  assert.deepEqual(options[0].path, ["A", "C", "D"]);
  assert.ok(options.length > 1);
  assert.throws(() => optimizeRoutes(nodes, "A", "X"), /valid intersection/);
});

test("traffic merge, intersection, sliding window, Kadane, and monotonic stacks work", () => {
  const records = [
    { intersectionCode: "A", timestamp: "2025-01-02T00:00:00.000Z", recordedAt: "2025-01-02T00:00:00.000Z" },
    { intersectionCode: "B", timestamp: "2025-01-01T00:00:00.000Z", recordedAt: "2025-01-01T00:00:00.000Z" }
  ];
  assert.deepEqual(compareTraffic([...records].reverse(), [...records].reverse()).map((item) => item.intersectionCode), ["B", "B", "A", "A"]);
  assert.deepEqual(mergeTrafficRecords(records).map((item) => item.intersectionCode), ["B", "A"]);
  assert.deepEqual(findTrafficIntersection(records, [records[1]]), [records[1]]);
  assert.deepEqual(slidingWindow([1, 2, 3, 4], 2), [3, 4]);
  assert.deepEqual(maxTrafficStreak([1, -3, 4, 2, -1]), { total: 6, start: 2, end: 3 });
  assert.deepEqual(nextGreater([2, 1, 3]), [3, 3, null]);
  assert.deepEqual(nextSmaller([4, 2, 5, 1]), [2, 1, 1, null]);
  assert.deepEqual(heapSort(records).map((item) => item.intersectionCode), ["B", "A"]);
  assert.equal(isBalanced("move(vehicle, [signal(30)])"), true);
  assert.equal(isBalanced("([)]"), false);
  assert.deepEqual(treeTraversals({ code: "A", left: { code: "B", left: null, right: null }, right: null }).preorder, ["A", "B"]);
  const viewTree = { value: 2, left: { value: 1, left: null, right: null }, right: { value: 3, left: null, right: null } };
  assert.deepEqual(treeViews(viewTree), { top: [1, 2, 3], right: [2, 3] });
});

test("DSA demo computes metrics from its input records", () => {
  const demo = analyzeDsa([{ code: "A", vehicleCount: 20, averageWaitSeconds: 12, roads: [] }], [{ intersectionCode: "A", recordedAt: "2025-01-01T00:00:00.000Z", emergency: false }], [{ registration: "CAR1" }]);
  assert.equal(demo.hashing.indexedVehicles, 1);
  assert.equal(demo.heaps.minimumWait, 12);
  assert.equal(demo.heaps.maximumTraffic, 20);
});
