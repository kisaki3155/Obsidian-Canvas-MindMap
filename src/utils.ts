import { Canvas, CanvasEdge, CanvasNode, requireApiVersion, TFile } from "obsidian";
import { CanvasData, CanvasEdgeData, CanvasFileData, CanvasNodeData, CanvasTextData } from "obsidian/canvas";

interface edgeT {
	fromOrTo: string;
	side: string,
	node: CanvasNode | CanvasNodeData,
}

interface TreeNode {
	id: string;
	children: TreeNode[];
}

export type CanvasDirection = 'top' | 'bottom' | 'left' | 'right';

export interface CanvasRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export function getDirectionEdgeSides(direction: CanvasDirection): { fromSide: CanvasDirection; toSide: CanvasDirection } {
	switch (direction) {
		case 'right':
			return { fromSide: 'right', toSide: 'left' };
		case 'left':
			return { fromSide: 'left', toSide: 'right' };
		case 'top':
			return { fromSide: 'top', toSide: 'bottom' };
		case 'bottom':
			return { fromSide: 'bottom', toSide: 'top' };
	}
}

export function rectsOverlap(a: CanvasRect, b: CanvasRect, margin: number = 20): boolean {
	return (
		a.x < b.x + b.width + margin &&
		a.x + a.width + margin > b.x &&
		a.y < b.y + b.height + margin &&
		a.y + a.height + margin > b.y
	);
}

export function findNonOverlappingPosition(
	baseRect: CanvasRect,
	existingRects: CanvasRect[],
	direction: CanvasDirection,
	margin: number = 20,
): { x: number; y: number } {
	const initialOverlaps = existingRects.some((r) => rectsOverlap(baseRect, r, margin));
	if (!initialOverlaps) {
		return { x: baseRect.x, y: baseRect.y };
	}

	const maxIterations = 50;

	if (direction === 'left' || direction === 'right') {
		let downY = baseRect.y;
		let upY = baseRect.y;

		for (let i = 0; i < maxIterations; i++) {
			const downRect: CanvasRect = { ...baseRect, y: downY };
			const downOverlaps = existingRects.filter((r) => rectsOverlap(downRect, r, margin));
			if (downOverlaps.length === 0) {
				return { x: baseRect.x, y: downY };
			}
			downY = Math.max(...downOverlaps.map((r) => r.y + r.height + margin));

			const upRect: CanvasRect = { ...baseRect, y: upY };
			const upOverlaps = existingRects.filter((r) => rectsOverlap(upRect, r, margin));
			if (upOverlaps.length === 0) {
				return { x: baseRect.x, y: upY };
			}
			upY = Math.min(...upOverlaps.map((r) => r.y - baseRect.height - margin));
		}

		return { x: baseRect.x, y: downY };
	}

	// top / bottom: shift along perpendicular x axis
	let rightX = baseRect.x;
	let leftX = baseRect.x;

	for (let i = 0; i < maxIterations; i++) {
		const rightRect: CanvasRect = { ...baseRect, x: rightX };
		const rightOverlaps = existingRects.filter((r) => rectsOverlap(rightRect, r, margin));
		if (rightOverlaps.length === 0) {
			return { x: rightX, y: baseRect.y };
		}
		rightX = Math.max(...rightOverlaps.map((r) => r.x + r.width + margin));

		const leftRect: CanvasRect = { ...baseRect, x: leftX };
		const leftOverlaps = existingRects.filter((r) => rectsOverlap(leftRect, r, margin));
		if (leftOverlaps.length === 0) {
			return { x: leftX, y: baseRect.y };
		}
		leftX = Math.min(...leftOverlaps.map((r) => r.x - baseRect.width - margin));
	}

	return { x: rightX, y: baseRect.y };
}

export const random = (e: number) => {
	let t = [];
	for (let n = 0; n < e; n++) {
		t.push((16 * Math.random() | 0).toString(16));
	}
	return t.join("");
};

export const createChildFileNode = (canvas: any, parentNode: any, file: TFile, path: string, y: number) => {
	const node = addNode(
		canvas, random(16),
		{
			x: parentNode.x + parentNode.width + 200,
			y: y,
			width: parentNode.width,
			height: parentNode.height * 0.6,

			type: 'file',
			content: file.path,
			subpath: path,
		}
	);

	addEdge(canvas, random(16), {
		fromOrTo: "from",
		side: "right",
		node: parentNode
	}, {
		fromOrTo: "to",
		side: "left",
		node: <CanvasNodeData>node
	});

	canvas.requestSave();

	return node;
};


export const addNode = (canvas: Canvas, id: string, {
	x,
	y,
	width,
	height,
	type,
	content,
	subpath,
}: {
	x: number,
	y: number,
	width: number,
	height: number,
	type: 'text' | 'file',
	content: string,
	subpath?: string,
}) => {
	if (!canvas) return;

	const data = canvas.getData();
	if (!data) return;

	const node: Partial<CanvasTextData | CanvasFileData> = {
		"id": id,
		"x": x,
		"y": y,
		"width": width,
		"height": height,
		"type": type,
	};

	switch (type) {
		case 'text':
			node.text = content;
			break;
		case 'file':
			node.file = content;
			if (subpath) node.subpath = subpath;
			break;
	}

	canvas.importData(<CanvasData>{
		"nodes": [
			...data.nodes,
			node],
		"edges": data.edges,
	});

	canvas.requestFrame();

	return node;
};

export const addEdge = (canvas: any, edgeID: string, fromEdge: edgeT, toEdge: edgeT) => {
	if (!canvas) return;

	const data = canvas.getData();
	if (!data) return;

	canvas.importData({
		"edges": [
			...data.edges,
			{
				"id": edgeID,
				"fromNode": fromEdge.node.id,
				"fromSide": fromEdge.side,
				"toNode": toEdge.node.id,
				"toSide": toEdge.side
			}
		],
		"nodes": data.nodes,
	});

	canvas.requestFrame();
};

export function buildTrees(canvasData: CanvasData, direction: 'LR' | 'RL' | 'TB' | 'BT'): TreeNode[] {
	const trees: TreeNode[] = [];
	const nodeMap: Map<string, TreeNode> = new Map();
	const edgeMap: Map<string, string[]> = new Map();

	canvasData.nodes.forEach(node => {
		nodeMap.set(node.id, {
			...node,
			children: []
		});
	});

	canvasData.edges.forEach(edge => {
		if (!edgeMap.has(edge.fromNode)) {
			edgeMap.set(edge.fromNode, []);
		}
		edgeMap.get(edge.fromNode)?.push(edge.toNode);
	});

	const rootNodes = canvasData.nodes.filter(node =>
		!canvasData.edges.some(edge => edge.toNode === node.id)
	);

	rootNodes.forEach(rootNode => {
		const tree = buildTree(rootNode.id, edgeMap, nodeMap, direction);
		trees.push(tree);
	});

	return trees;
}

function buildTree(nodeId: string, edgeMap: Map<string, string[]>, nodeMap: Map<string, TreeNode>, direction: 'LR' | 'RL' | 'TB' | 'BT'): TreeNode {
	const node = nodeMap.get(nodeId) as TreeNode;

	edgeMap.get(nodeId)?.forEach(childId => {
		if (shouldAddChild(nodeId, childId, direction, nodeMap)) {
			node.children.push(buildTree(childId, edgeMap, nodeMap, direction));
		}
	});
	return node;
}

function shouldAddChild(parentId: string, childId: string, direction: 'LR' | 'RL' | 'TB' | 'BT', nodeMap: Map<string, TreeNode>): boolean {
	const parent = nodeMap.get(parentId) as unknown as CanvasNodeData;
	const child = nodeMap.get(childId) as unknown as CanvasNodeData;

	switch (direction) {
		case 'LR':
			return parent.x < child.x;
		case 'RL':
			return parent.x > child.x;
		case 'TB':
			return parent.y < child.y;
		case 'BT':
			return parent.y > child.y;
		default:
			return true;
	}
}

