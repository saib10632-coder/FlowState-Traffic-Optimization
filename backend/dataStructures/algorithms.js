export const DIRECTIONS = ["north", "south", "east", "west"];
export const DIRECTION_GROUPS = { north: "NS", south: "NS", east: "EW", west: "EW" };
export const SIGNAL_SECONDS = { low: 15, medium: 30, high: 45 };
export const DENSITY_WEIGHT = { low: 1, medium: 1.65, high: 2.6 };

export class ChainedHashTable {
  constructor(capacity = 53) { this.buckets = Array.from({ length: capacity }, () => []); }
  hash(key) { let hash = 0; for (const char of String(key).toUpperCase()) hash = (hash * 31 + char.charCodeAt(0)) % this.buckets.length; return hash; }
  set(key, value) { const bucket = this.buckets[this.hash(key)], existing = bucket.find((entry) => entry[0] === key); if (existing) existing[1] = value; else bucket.push([key, value]); }
  get(key) { return this.buckets[this.hash(key)].find((entry) => entry[0] === key)?.[1]; }
  delete(key) { const bucket = this.buckets[this.hash(key)], index = bucket.findIndex((entry) => entry[0] === key); if (index < 0) return false; bucket.splice(index, 1); return true; }
}

export class SinglyLinkedList {
  constructor() { this.head = null; this.length = 0; }
  append(value) { const node = { value, next: null }; if (!this.head) this.head = node; else { let tail = this.head; while (tail.next) tail = tail.next; tail.next = node; } this.length += 1; }
  reverse() { let previous = null, current = this.head; while (current) { const next = current.next; current.next = previous; previous = current; current = next; } this.head = previous; return this; }
  toArray() { const values = []; for (let node = this.head; node; node = node.next) values.push(node.value); return values; }
  hasCycle() { let slow = this.head, fast = this.head; while (fast?.next) { slow = slow.next; fast = fast.next.next; if (slow === fast) return true; } return false; }
}

export class DoublyLinkedList {
  constructor() { this.head = null; this.tail = null; this.length = 0; }
  append(value) { const node = { value, prev: this.tail, next: null }; if (this.tail) this.tail.next = node; else this.head = node; this.tail = node; this.length += 1; }
  toArray(reverse = false) { const result = []; for (let node = reverse ? this.tail : this.head; node; node = reverse ? node.prev : node.next) result.push(node.value); return result; }
}

export class CircularLinkedList {
  constructor(values = []) {
    this.nodes = values.map((value) => ({ value, next: null }));
    this.nodes.forEach((node, index) => { node.next = this.nodes[(index + 1) % this.nodes.length] ?? null; });
    this.current = this.nodes[0] ?? null;
  }
  next(predicate = () => true) {
    if (!this.current) return null;
    const start = this.current;
    do { const value = this.current.value; this.current = this.current.next; if (predicate(value)) return value; } while (this.current && this.current !== start);
    return null;
  }
}

export class LinkedStack {
  constructor() { this.topNode = null; this.size = 0; }
  push(value) { this.topNode = { value, next: this.topNode }; this.size += 1; }
  pop() { if (!this.topNode) return null; const value = this.topNode.value; this.topNode = this.topNode.next; this.size -= 1; return value; }
  peek() { return this.topNode?.value ?? null; }
}

export class Queue {
  constructor() { this.items = []; this.front = 0; }
  enqueue(value) { this.items.push(value); }
  dequeue() { if (this.front >= this.items.length) return null; const value = this.items[this.front++]; if (this.front > 32 && this.front * 2 > this.items.length) { this.items = this.items.slice(this.front); this.front = 0; } return value; }
  get size() { return this.items.length - this.front; }
}

export class StackUsingQueues {
  constructor() { this.queue = new Queue(); }
  push(value) { const next = new Queue(); next.enqueue(value); while (this.queue.size) next.enqueue(this.queue.dequeue()); this.queue = next; }
  pop() { return this.queue.dequeue(); }
  peek() { const value = this.pop(); if (value !== null) this.push(value); return value; }
}

export class QueueUsingStacks {
  constructor() { this.input = []; this.output = []; }
  enqueue(value) { this.input.push(value); }
  dequeue() { if (!this.output.length) while (this.input.length) this.output.push(this.input.pop()); return this.output.pop() ?? null; }
}

export class BinaryHeap {
  constructor(compare = (a, b) => a - b) { this.items = []; this.compare = compare; }
  push(value) { this.items.push(value); let index = this.items.length - 1; while (index) { const parent = Math.floor((index - 1) / 2); if (this.compare(this.items[index], this.items[parent]) >= 0) break; [this.items[index], this.items[parent]] = [this.items[parent], this.items[index]]; index = parent; } }
  pop() {
    if (!this.items.length) return null;
    const root = this.items[0], last = this.items.pop();
    if (this.items.length) { this.items[0] = last; let index = 0; while (true) { let best = index, left = index * 2 + 1, right = left + 1; if (left < this.items.length && this.compare(this.items[left], this.items[best]) < 0) best = left; if (right < this.items.length && this.compare(this.items[right], this.items[best]) < 0) best = right; if (best === index) break; [this.items[index], this.items[best]] = [this.items[best], this.items[index]]; index = best; } }
    return root;
  }
  get size() { return this.items.length; }
}

export class PriorityQueue {
  constructor() { this.sequence = 0; this.heap = new BinaryHeap((a, b) => b.priority - a.priority || a.sequence - b.sequence); }
  enqueue(value, priority = 0) { this.heap.push({ value, priority, sequence: this.sequence++ }); }
  dequeue() { return this.heap.pop()?.value ?? null; }
  get size() { return this.heap.size; }
}

export class BinarySearchTree {
  constructor() { this.root = null; }
  insert(value) { const add = (node) => !node ? { value, left: null, right: null } : value < node.value ? (node.left = add(node.left), node) : value > node.value ? (node.right = add(node.right), node) : node; this.root = add(this.root); }
  search(value) { let node = this.root; while (node && node.value !== value) node = value < node.value ? node.left : node.right; return node?.value ?? null; }
  delete(value) { const remove = (node) => { if (!node) return null; if (value < node.value) node.left = remove(node.left); else if (value > node.value) node.right = remove(node.right); else if (!node.left) return node.right; else if (!node.right) return node.left; else { let next = node.right; while (next.left) next = next.left; node.value = next.value; const key = next.value; const removeNext = (current) => { if (key < current.value) current.left = removeNext(current.left); else if (key > current.value) current.right = removeNext(current.right); else return current.right; return current; }; node.right = removeNext(node.right); } return node; }; this.root = remove(this.root); }
}

export class AVLTree {
  constructor() { this.root = null; }
  height(node) { return node?.height ?? 0; }
  rotateRight(root) { const pivot = root.left, middle = pivot.right; pivot.right = root; root.left = middle; root.height = 1 + Math.max(this.height(root.left), this.height(root.right)); pivot.height = 1 + Math.max(this.height(pivot.left), this.height(pivot.right)); return pivot; }
  rotateLeft(root) { const pivot = root.right, middle = pivot.left; pivot.left = root; root.right = middle; root.height = 1 + Math.max(this.height(root.left), this.height(root.right)); pivot.height = 1 + Math.max(this.height(pivot.left), this.height(pivot.right)); return pivot; }
  insert(value) { const add = (node) => { if (!node) return { value, left: null, right: null, height: 1 }; if (value === node.value) return node; if (value < node.value) node.left = add(node.left); else node.right = add(node.right); node.height = 1 + Math.max(this.height(node.left), this.height(node.right)); const balance = this.height(node.left) - this.height(node.right); if (balance > 1 && value < node.left.value) return this.rotateRight(node); if (balance < -1 && value > node.right.value) return this.rotateLeft(node); if (balance > 1 && value > node.left.value) { node.left = this.rotateLeft(node.left); return this.rotateRight(node); } if (balance < -1 && value < node.right.value) { node.right = this.rotateRight(node.right); return this.rotateLeft(node); } return node; }; this.root = add(this.root); }
  search(value) { let node = this.root; while (node && node.value !== value) node = value < node.value ? node.left : node.right; return node?.value ?? null; }
}

export function validateBST(root) { const check = (node, min, max) => !node || (node.value > min && node.value < max && check(node.left, min, node.value) && check(node.right, node.value, max)); return check(root, -Infinity, Infinity); }

export class RedBlackTree {
  constructor() { this.nil = { color: "BLACK" }; this.nil.left = this.nil; this.nil.right = this.nil; this.nil.parent = this.nil; this.root = this.nil; }
  rotateLeft(node) { const pivot = node.right; node.right = pivot.left; if (pivot.left !== this.nil) pivot.left.parent = node; pivot.parent = node.parent; if (node.parent === this.nil) this.root = pivot; else if (node === node.parent.left) node.parent.left = pivot; else node.parent.right = pivot; pivot.left = node; node.parent = pivot; }
  rotateRight(node) { const pivot = node.left; node.left = pivot.right; if (pivot.right !== this.nil) pivot.right.parent = node; pivot.parent = node.parent; if (node.parent === this.nil) this.root = pivot; else if (node === node.parent.right) node.parent.right = pivot; else node.parent.left = pivot; pivot.right = node; node.parent = pivot; }
  insert(value) {
    let node = { value, color: "RED", left: this.nil, right: this.nil, parent: this.nil }, parent = this.nil, current = this.root;
    while (current !== this.nil) { parent = current; if (value === current.value) return; current = value < current.value ? current.left : current.right; }
    node.parent = parent; if (parent === this.nil) this.root = node; else if (value < parent.value) parent.left = node; else parent.right = node;
    while (node.parent.color === "RED") {
      if (node.parent === node.parent.parent.left) { let uncle = node.parent.parent.right; if (uncle.color === "RED") { node.parent.color = "BLACK"; uncle.color = "BLACK"; node.parent.parent.color = "RED"; node = node.parent.parent; } else { if (node === node.parent.right) { node = node.parent; this.rotateLeft(node); } node.parent.color = "BLACK"; node.parent.parent.color = "RED"; this.rotateRight(node.parent.parent); } }
      else { let uncle = node.parent.parent.left; if (uncle.color === "RED") { node.parent.color = "BLACK"; uncle.color = "BLACK"; node.parent.parent.color = "RED"; node = node.parent.parent; } else { if (node === node.parent.left) { node = node.parent; this.rotateRight(node); } node.parent.color = "BLACK"; node.parent.parent.color = "RED"; this.rotateLeft(node.parent.parent); } }
    }
    this.root.color = "BLACK";
  }
  find(value) { let node = this.root; while (node !== this.nil && node.value !== value) node = value < node.value ? node.left : node.right; return node; }
  transplant(oldNode, newNode) { if (oldNode.parent === this.nil) this.root = newNode; else if (oldNode === oldNode.parent.left) oldNode.parent.left = newNode; else oldNode.parent.right = newNode; newNode.parent = oldNode.parent; }
  minimum(node) { while (node.left !== this.nil) node = node.left; return node; }
  delete(value) {
    const target = this.find(value); if (target === this.nil) return;
    let moved = target, original = moved.color, fix;
    if (target.left === this.nil) { fix = target.right; this.transplant(target, target.right); }
    else if (target.right === this.nil) { fix = target.left; this.transplant(target, target.left); }
    else { moved = this.minimum(target.right); original = moved.color; fix = moved.right; if (moved.parent === target) fix.parent = moved; else { this.transplant(moved, moved.right); moved.right = target.right; moved.right.parent = moved; } this.transplant(target, moved); moved.left = target.left; moved.left.parent = moved; moved.color = target.color; }
    if (original === "BLACK") this.fixDelete(fix);
  }
  fixDelete(node) {
    while (node !== this.root && node.color === "BLACK") {
      if (node === node.parent.left) { let sibling = node.parent.right; if (sibling.color === "RED") { sibling.color = "BLACK"; node.parent.color = "RED"; this.rotateLeft(node.parent); sibling = node.parent.right; } if (sibling.left.color === "BLACK" && sibling.right.color === "BLACK") { sibling.color = "RED"; node = node.parent; } else { if (sibling.right.color === "BLACK") { sibling.left.color = "BLACK"; sibling.color = "RED"; this.rotateRight(sibling); sibling = node.parent.right; } sibling.color = node.parent.color; node.parent.color = "BLACK"; sibling.right.color = "BLACK"; this.rotateLeft(node.parent); node = this.root; } }
      else { let sibling = node.parent.left; if (sibling.color === "RED") { sibling.color = "BLACK"; node.parent.color = "RED"; this.rotateRight(node.parent); sibling = node.parent.left; } if (sibling.right.color === "BLACK" && sibling.left.color === "BLACK") { sibling.color = "RED"; node = node.parent; } else { if (sibling.left.color === "BLACK") { sibling.right.color = "BLACK"; sibling.color = "RED"; this.rotateLeft(sibling); sibling = node.parent.left; } sibling.color = node.parent.color; node.parent.color = "BLACK"; sibling.left.color = "BLACK"; this.rotateRight(node.parent); node = this.root; } }
    }
    node.color = "BLACK";
  }
}

export function signalDuration(level) { return SIGNAL_SECONDS[level] ?? SIGNAL_SECONDS.medium; }
export function signalPlanFor(phase, emergencyDirection = null) {
  if (!["NS", "EW"].includes(phase)) throw new Error("Signal phase must be NS or EW.");
  return DIRECTIONS.map((direction) => ({
    direction,
    status: DIRECTION_GROUPS[direction] === phase ? "green" : "red",
    emergencyPriority: Boolean(emergencyDirection && direction === emergencyDirection)
  }));
}
export function compareTraffic(left, right) { const result = []; let a = 0, b = 0; while (a < left.length && b < right.length) result.push(left[a].timestamp <= right[b].timestamp ? left[a++] : right[b++]); return result.concat(left.slice(a), right.slice(b)); }
export function mergeTrafficRecords(records) { if (records.length < 2) return records; const middle = Math.floor(records.length / 2); return compareTraffic(mergeTrafficRecords(records.slice(0, middle)), mergeTrafficRecords(records.slice(middle))); }
export function findTrafficIntersection(left, right) { const keys = new Set(left.map((record) => `${record.intersectionCode}:${record.timestamp}`)); return right.filter((record) => keys.has(`${record.intersectionCode}:${record.timestamp}`)); }
export function slidingWindow(values, size = 5) { return values.slice(-Math.max(0, size)); }
export function maxTrafficStreak(values) { let best = 0, current = 0, start = 0, bestStart = null, bestEnd = null; values.forEach((value, index) => { current += value; if (current > best) { best = current; bestStart = start; bestEnd = index; } if (current < 0) { current = 0; start = index + 1; } }); return { total: best, start: bestStart, end: bestEnd }; }
export function nextGreater(values) { const result = Array(values.length).fill(null), stack = []; values.forEach((value, index) => { while (stack.length && values[stack[stack.length - 1]] < value) result[stack.pop()] = value; stack.push(index); }); return result; }
export function nextSmaller(values) { const result = Array(values.length).fill(null), stack = []; values.forEach((value, index) => { while (stack.length && values[stack[stack.length - 1]] > value) result[stack.pop()] = value; stack.push(index); }); return result; }
export function heapSort(records) { const heap = new BinaryHeap((a, b) => new Date(a.recordedAt) - new Date(b.recordedAt)); records.forEach((record) => heap.push(record)); const output = []; while (heap.size) output.push(heap.pop()); return output; }
export function isBalanced(expression) { const stack = [], pairs = { ")": "(", "]": "[", "}": "{" }; for (const char of expression) { if ("([{".includes(char)) stack.push(char); else if (pairs[char] && stack.pop() !== pairs[char]) return false; } return stack.length === 0; }

export function treeTraversals(root) {
  const result = { inorder: [], preorder: [], postorder: [], levelOrder: [] };
  const walk = (node) => { if (!node) return; result.preorder.push(node.code); walk(node.left); result.inorder.push(node.code); walk(node.right); result.postorder.push(node.code); };
  walk(root);
  if (root) { const queue = [root]; for (let index = 0; index < queue.length; index += 1) { const node = queue[index]; result.levelOrder.push(node.code); if (node.left) queue.push(node.left); if (node.right) queue.push(node.right); } }
  return result;
}

export function treeViews(root) {
  if (!root) return { top: [], right: [] };
  const queue = [{ node: root, distance: 0, depth: 0 }], top = new Map(), right = new Map();
  for (let index = 0; index < queue.length; index += 1) {
    const item = queue[index];
    if (!top.has(item.distance)) top.set(item.distance, item.node.value);
    right.set(item.depth, item.node.value);
    if (item.node.left) queue.push({ node: item.node.left, distance: item.distance - 1, depth: item.depth + 1 });
    if (item.node.right) queue.push({ node: item.node.right, distance: item.distance + 1, depth: item.depth + 1 });
  }
  return { top: [...top.entries()].sort((a, b) => a[0] - b[0]).map((entry) => entry[1]), right: [...right.values()] };
}

export function optimizeRoutes(intersections, source, destination, limit = 3) {
  const nodes = new Map(intersections.map((intersection) => [intersection.code, intersection]));
  if (!nodes.has(source) || !nodes.has(destination)) throw new Error("Source and destination must be valid intersection codes.");
  const routes = [];
  const visit = (code, path, minutes, distance, congestion) => {
    if (code === destination) { routes.push({ path, estimatedMinutes: Math.round(minutes * 10) / 10, distanceKm: Math.round(distance * 100) / 100, congestion }); return; }
    for (const road of nodes.get(code).roads) {
      if (!nodes.has(road.to) || path.includes(road.to)) continue;
      const traffic = nodes.get(road.to), factor = DENSITY_WEIGHT[traffic.trafficLevel] ?? 1;
      const speed = Math.max(8, road.speedLimitKph / factor);
      const roadMinutes = road.distanceKm / speed * 60 + (traffic.averageWaitSeconds || 0) / 60;
      visit(road.to, [...path, road.to], minutes + roadMinutes, distance + road.distanceKm, factor);
    }
  };
  visit(source, [source], 0, 0, 1);
  return routes.sort((a, b) => a.estimatedMinutes - b.estimatedMinutes).slice(0, limit);
}

export function analyzeDsa(intersections = [], records = [], vehicles = [], emergencyVehicles = []) {
  const historyList = new DoublyLinkedList(); records.forEach((record) => historyList.append(record));
  const vehicleList = new SinglyLinkedList(); records.forEach((record) => vehicleList.append(record));
  const reversedVehicles = new SinglyLinkedList(); vehicles.forEach((vehicle) => reversedVehicles.append(vehicle.registration)); reversedVehicles.reverse();
  const bst = new BinarySearchTree(); intersections.forEach((item) => bst.insert(item.code));
  const avl = new AVLTree(); intersections.forEach((item) => avl.insert(item.code));
  const rb = new RedBlackTree(); intersections.forEach((item) => rb.insert(item.code)); rb.delete(intersections[0]?.code);
  const root = intersections.reduce((tree, item, index) => { if (index === 0) return { code: item.code, left: null, right: null }; const node = { code: item.code, left: null, right: null }; let current = tree; while (current.right) current = current.right; current.right = node; return tree; }, null);
  const trafficValues = intersections.map((item) => item.vehicleCount || 0);
  const maxHeap = new BinaryHeap((a, b) => b - a); trafficValues.forEach((value) => maxHeap.push(value));
  const minHeap = new BinaryHeap((a, b) => a - b); intersections.forEach((item) => minHeap.push(item.averageWaitSeconds || 0));
  const waitingQueue = new Queue(); intersections.forEach((item) => { for (let index = 0; index < (item.queuedVehicles || 0); index += 1) waitingQueue.enqueue(`${item.code}-${index}`); });
  const priority = new PriorityQueue(); emergencyVehicles.filter((vehicle) => vehicle.status !== "cleared").forEach((vehicle) => priority.enqueue(vehicle, vehicle.priority));
  const stackQueue = new StackUsingQueues(); stackQueue.push("undo"); stackQueue.push("latest");
  const queueStack = new QueueUsingStacks(); queueStack.enqueue("first"); queueStack.enqueue("second");
  const history = records.map((record) => ({ ...record, timestamp: new Date(record.recordedAt).toISOString() }));
  return {
    hashing: { method: "Separate chaining", indexedVehicles: vehicles.length, averageLookup: "O(1)" },
    linkedLists: { vehicles: vehicleList.length, history: historyList.length, signalRotation: DIRECTIONS },
    listAlgorithms: { reversedVehiclePreview: reversedVehicles.toArray().slice(0, 3), cycleDetected: vehicleList.hasCycle(), reversedHistoryPreview: historyList.toArray(true).slice(0, 3).map((record) => record.intersectionCode), merged: mergeTrafficRecords(history).length, intersectionCount: findTrafficIntersection(history, history.slice(0, 3)).length },
    stacksAndQueues: { linkedStack: "push / pop / peek", stackUsingQueues: stackQueue.pop(), queueUsingStacks: queueStack.dequeue(), waitingQueue: waitingQueue.size, priorityQueue: priority.size, nextEmergency: priority.dequeue()?.registration ?? null, balancedReceipt: isBalanced("signal(duration, [30])") },
    trees: { hierarchy: treeTraversals(root), bstValid: validateBST(bst.root), views: treeViews(bst.root), bstSearch: intersections[0] ? bst.search(intersections[0].code) !== null : false, avlSearch: intersections[0] ? avl.search(intersections[0].code) !== null : false, balancedTreeHeights: { avl: avl.height(avl.root), redBlack: redBlackHeight(rb.root, rb.nil) }, redBlackDelete: "executed" },
    heaps: { minimumWait: minHeap.pop(), maximumTraffic: maxHeap.pop(), heapSortedRecords: heapSort(history).length },
    analytics: { recentWindow: slidingWindow(records, 5).length, maximumTrafficStreak: maxTrafficStreak(trafficValues), nextHigher: nextGreater(trafficValues).filter((value) => value !== null).length, nextLower: nextSmaller(trafficValues).filter((value) => value !== null).length }
  };
}

function redBlackHeight(node, nil) { return node === nil ? 0 : 1 + Math.max(redBlackHeight(node.left, nil), redBlackHeight(node.right, nil)); }
