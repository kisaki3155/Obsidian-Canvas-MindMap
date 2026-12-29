import { Canvas, CanvasEdge, CanvasNode, ItemView, Plugin, TFile } from 'obsidian';
import { around } from "monkey-around";
import {
	addEdge,
	addNode,
	CanvasDirection,
	CanvasRect,
	createChildFileNode,
	findNonOverlappingPosition,
	getDirectionEdgeSides,
	random,
} from "./utils";
import { mergeSettings, MindMapSettings, MindMapSettingTab } from "./mindMapSettings";
import { CanvasEdgeData } from "obsidian/canvas";
import { matchHotkey, matchModifierOnly } from "./hotkeys";
import { t } from "./i18n";

const isEditableNode = (node: any): boolean => {
	return Boolean(node && !node.label && !node.url && typeof node.startEditing === 'function');
};

const getArrowDirection = (key: string): CanvasDirection | null => {
	switch (key) {
		case 'ArrowUp':
			return 'top';
		case 'ArrowDown':
			return 'bottom';
		case 'ArrowLeft':
			return 'left';
		case 'ArrowRight':
			return 'right';
		default:
			return null;
	}
};

const hasVisibleElement = (selector: string, doc: Document = document): boolean => {
	const win = doc.defaultView || window;
	const elements = doc.querySelectorAll(selector);
	for (let i = 0; i < elements.length; i++) {
		const el = elements[i] as HTMLElement;
		const style = win.getComputedStyle(el);
		if (style.display !== 'none' && style.visibility !== 'hidden' && el.getBoundingClientRect().height > 0) {
			return true;
		}
	}
	return false;
};

const isNodeEditing = (node: CanvasNode | null | undefined): boolean => {
	if (!node) return false;
	return Boolean(node.isEditing || node.nodeEl?.classList.contains('is-editing'));
};

const isTargetInsideCanvasNodeEditor = (target: EventTarget | null): boolean => {
	if (!(target instanceof HTMLElement)) return false;
	if (target.closest('.canvas-node .cm-editor') || target.closest('.canvas-node .cm-content')) {
		return true;
	}
	if (target.closest('.canvas-node')) {
		const tag = target.tagName;
		if (target.isContentEditable || tag === 'TEXTAREA' || tag === 'INPUT') {
			return true;
		}
	}
	return false;
};

const findEditingNode = (canvas: Canvas, target: EventTarget | null, inNodeEditor: boolean): CanvasNode | null => {
	if (inNodeEditor && target instanceof HTMLElement) {
		let matched: CanvasNode | null = null;
		if (canvas.nodes) {
			canvas.nodes.forEach((node) => {
				if (
					!matched && (
						node.nodeEl?.contains(target) ||
						node.containerEl?.contains(target) ||
						node.contentEl?.contains(target)
					)
				) {
					matched = node;
				}
			});
		}
		if (matched) return matched;

		if (canvas.selection.size === 1) {
			const selected = canvas.selection.values().next().value as CanvasNode | undefined;
			if (selected) return selected;
		}
	}

	if (canvas.selection.size === 1) {
		const selected = canvas.selection.values().next().value as CanvasNode | undefined;
		if (selected && isNodeEditing(selected)) {
			return selected;
		}
	}

	let found: CanvasNode | null = null;
	if (canvas.nodes) {
		canvas.nodes.forEach((node) => {
			if (!found && isNodeEditing(node)) {
				found = node;
			}
		});
	}
	return found;
};

const exitNodeEditing = (canvas: Canvas, node: CanvasNode | null, doc: Document = document): void => {
	if (node) {
		(node as any).stopEditing?.();
		node.setIsEditing?.(false);
		if (isNodeEditing(node) && typeof node.child?.showPreview === 'function') {
			node.child.showPreview(true);
		}
		node.child?.editor?.blur?.();
	}

	const activeEl = doc.activeElement;
	if (activeEl instanceof HTMLElement && (activeEl.closest('.canvas-node') || activeEl.closest('.cm-content'))) {
		activeEl.blur();
	}

	if (node) {
		canvas.selectOnly(node);
	}
	canvas.wrapperEl?.focus();
};

const selectCreatedNode = (canvas: Canvas, nodeId: string, autoEdit: boolean): void => {
	setTimeout(() => {
		const realNode = canvas.nodes?.get(nodeId);
		if (!realNode) return;
		canvas.selectOnly(realNode);
		canvas.zoomToSelection();
		if (autoEdit && isEditableNode(realNode)) {
			realNode.startEditing?.();
		} else {
			canvas.wrapperEl?.focus();
		}
	}, 0);
};

const isInputElementOutsideNode = (target: EventTarget | null): boolean => {
	if (!(target instanceof HTMLElement)) return false;
	if (target.closest('.canvas-node')) return false;
	const tag = target.tagName;
	return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
};

const createEdge = async (
	node1: any,
	node2: any,
	canvas: any,
	fromSide: CanvasDirection = 'right',
	toSide: CanvasDirection = 'left',
) => {
	addEdge(canvas, random(16), {
		fromOrTo: "from",
		side: fromSide,
		node: node1
	}, {
		fromOrTo: "to",
		side: toSide,
		node: node2
	});
};

const findTreeNavigationTarget = (canvas: Canvas, selectedItem: CanvasNode, direction: CanvasDirection): CanvasNode | null => {
	const edges = canvas.getEdgesForNode(selectedItem);
	const isVertical = direction === 'top' || direction === 'bottom';

	// 1. Direct connected edges leaving or entering along the requested direction side
	const directTargets: CanvasNode[] = [];
	const seenIds: Record<string, boolean> = {};
	const addTarget = (node: CanvasNode | undefined) => {
		if (!node || node.id === selectedItem.id || seenIds[node.id]) return;
		seenIds[node.id] = true;
		directTargets.push(node);
	};

	for (let i = 0; i < edges.length; i++) {
		const edge = edges[i];
		if (edge.from.node.id === selectedItem.id && edge.from.side === direction) {
			addTarget(edge.to.node);
		} else if (edge.to.node.id === selectedItem.id && edge.to.side === direction) {
			addTarget(edge.from.node);
		}
	}

	if (directTargets.length > 0) {
		directTargets.sort((a: CanvasNode, b: CanvasNode) => isVertical ? a.x - b.x : a.y - b.y);
		const midIndex = Math.floor((directTargets.length - 1) / 2);
		return directTargets[midIndex];
	}

	// 2. Fallback for top / bottom: navigate between siblings sharing the same parent
	if (isVertical) {
		const incoming = edges.filter((edge: CanvasEdge) => edge.to.node.id === selectedItem.id);
		if (incoming.length > 0) {
			const parentNode = incoming[0].from.node;
			const siblings = canvas.getEdgesForNode(parentNode)
				.filter((edge: CanvasEdge) => edge.from.node.id === parentNode.id)
				.map((edge: CanvasEdge) => edge.to.node)
				.sort((a: CanvasNode, b: CanvasNode) => a.y - b.y);
			const currentIndex = siblings.findIndex((n: CanvasNode) => n.id === selectedItem.id);
			if (currentIndex !== -1) {
				const targetIndex = direction === 'top' ? currentIndex - 1 : currentIndex + 1;
				if (targetIndex >= 0 && targetIndex < siblings.length) {
					return siblings[targetIndex];
				}
			}
		}
	}

	return null;
};

const findSpatialNavigationTarget = (canvas: Canvas, selectedItem: CanvasNode, direction: CanvasDirection): CanvasNode | undefined => {
	const viewportNodes = canvas.getViewportNodes();
	const { x, y, width, height } = selectedItem;

	const isVertical = direction === "top" || direction === "bottom";
	const comparePrimary = isVertical
		? (a: CanvasNode, b: CanvasNode) => direction === "top" ? b.y - a.y : a.y - b.y
		: (a: CanvasNode, b: CanvasNode) => direction === "left" ? b.x - a.x : a.x - b.x;
	const compareSecondary = isVertical
		? (a: CanvasNode, b: CanvasNode) => Math.abs(a.x - x) - Math.abs(b.x - x)
		: (a: CanvasNode, b: CanvasNode) => Math.abs(a.y - y) - Math.abs(b.y - y);

	const directionMatch = (node: CanvasNode) =>
		node.id !== selectedItem.id && (
			direction === "top" ? node.y < y
				: direction === "bottom" ? node.y > y
					: direction === "left" ? node.x < x
						: node.x > x
		);

	const inRangeMatch = (node: CanvasNode) => {
		const inRange = isVertical
			? node.x < x + width / 2 && node.x + node.width > x + width / 2
			: node.y < y + height / 2 && node.y + node.height > y + height / 2;
		return inRange && directionMatch(node);
	};

	const filteredNodes = viewportNodes.filter(inRangeMatch);
	const sortedNodes = filteredNodes.length > 0
		? filteredNodes.sort(comparePrimary)
		: viewportNodes.filter(directionMatch).sort(compareSecondary);
	return sortedNodes[0];
};

const navigate = (canvas: Canvas, direction: CanvasDirection) => {
	const currentSelection = canvas.selection;
	if (currentSelection.size !== 1) return;

	const selectedItem = currentSelection.values().next().value as CanvasNode;
	if (isNodeEditing(selectedItem)) return;

	const nextNode =
		findTreeNavigationTarget(canvas, selectedItem, direction) ||
		findSpatialNavigationTarget(canvas, selectedItem, direction);

	if (nextNode) {
		canvas.selectOnly(nextNode);
		canvas.zoomToSelection();
		canvas.wrapperEl?.focus();
	}

	return nextNode;
};

const createDirectionalConnectedNode = async (canvas: Canvas, direction: CanvasDirection, autoEdit: boolean) => {
	const selection = canvas.selection;
	if (selection.size !== 1) return;

	const node = selection.values().next().value as CanvasNode;
	if (!node || isNodeEditing(node)) return;

	const GAP_X = 200;
	const GAP_Y = 120;
	const MARGIN = 20;

	const baseRect: CanvasRect = {
		x: direction === 'left'
			? node.x - node.width - GAP_X
			: direction === 'right'
				? node.x + node.width + GAP_X
				: node.x,
		y: direction === 'top'
			? node.y - node.height - GAP_Y
			: direction === 'bottom'
				? node.y + node.height + GAP_Y
				: node.y,
		width: node.width,
		height: node.height,
	};

	const existingRects: CanvasRect[] = [];
	if (canvas.nodes) {
		canvas.nodes.forEach((n) => {
			existingRects.push({ x: n.x, y: n.y, width: n.width, height: n.height });
		});
	}

	const { x, y } = findNonOverlappingPosition(baseRect, existingRects, direction, MARGIN);

	const tempChildNode = addNode(
		canvas, random(16), {
			x,
			y,
			width: node.width,
			height: node.height,
			type: 'text',
			content: "",
		}
	);

	if (!tempChildNode?.id) return;

	const { fromSide, toSide } = getDirectionEdgeSides(direction);
	await createEdge(node, tempChildNode, canvas, fromSide, toSide);

	canvas.requestSave();
	selectCreatedNode(canvas, tempChildNode.id, autoEdit);

	return tempChildNode;
};

const childNode = async (canvas: Canvas, parentNode: CanvasNode, y: number) => {
	const tempChildNode = addNode(
		canvas, random(16), {
			x: parentNode.x + parentNode.width + 200,
			y: y,
			width: parentNode.width,
			height: parentNode.height,
			type: 'text',
			content: "",
		}
	);
	await createEdge(parentNode, tempChildNode, canvas, 'right', 'left');

	canvas.deselectAll();
	const node = canvas.nodes?.get(tempChildNode?.id!);
	if (!node) return;
	canvas.selectOnly(node);

	canvas.requestSave();

	return tempChildNode;
};

const createChildNode = async (canvas: Canvas, ignored: boolean) => {
	if (canvas.selection.size !== 1) return;
	const parentNode = canvas.selection.entries().next().value[1];

	if (isNodeEditing(parentNode) && !ignored) return;

	let tempChildNode;
	const canvasData = canvas.getData();

	const prevParentEdges = canvasData.edges.filter((item: CanvasEdgeData) => {
		return (item.fromNode === parentNode.id && item.toSide === "left");
	});

	if (prevParentEdges.length === 0) {
		tempChildNode = await childNode(canvas, parentNode, parentNode.y);
	} else {
		tempChildNode = await siblingNode(canvas, parentNode, prevParentEdges);
	}

	return tempChildNode;
};

const siblingNode = async (canvas: Canvas, parentNode: CanvasNode, prevParentEdges: CanvasEdgeData[]) => {
	const allEdges = canvas.getEdgesForNode(parentNode).filter((item: CanvasEdge) => {
		return prevParentEdges.some((edge: CanvasEdgeData) => {
			return item.to.node.id === edge.toNode;
		});
	});

	const allNodes = allEdges.map((edge: CanvasEdge) => edge.to.node);
	allNodes.sort((a, b) => a.y - b.y);
	const lastNode = allNodes[allNodes.length - 1];
	canvas.selectOnly(lastNode);
	return await createSiblingNode(canvas, false);
};

const createSiblingNode = async (canvas: Canvas, ignored: boolean) => {
	if (canvas.selection.size !== 1) return;
	const selectedNode = canvas.selection.entries().next().value[1];

	if (isNodeEditing(selectedNode) && !ignored) return;

	const incomingEdges = canvas.getEdgesForNode(selectedNode).filter((edge: CanvasEdge) => edge.to.node.id === selectedNode.id);
	if (incomingEdges.length === 0) return;
	const parentNode = incomingEdges[0].from.node;

	const newYPosition = selectedNode.y + selectedNode.height / 2 + 110;
	const newChildNode = await childNode(canvas, parentNode, newYPosition);

	const leftSideEdges = canvas.getEdgesForNode(parentNode).filter((edge: CanvasEdge) => edge.from.node.id === parentNode.id && edge.to.side === "left");

	const nodes = leftSideEdges.map((edge: CanvasEdge) => edge.to.node);
	const totalHeight = nodes.reduce((acc: number, node: CanvasNode) => acc + node.height + 20, 0);

	nodes.sort((a, b) => a.y - b.y);

	if (nodes.length <= 1) return newChildNode;
	if (nodes.length > 1 && nodes[0].x === nodes[1]?.x) {
		nodes.forEach((node: CanvasNode, index: number) => {
			const yPos = index === 0 ? parentNode.y + parentNode.height / 2 - totalHeight / 2 : nodes[index - 1].y + nodes[index - 1].height + 20;
			node.moveTo({ x: selectedNode.x, y: yPos });
		});
	}

	canvas.requestSave();
	return newChildNode;
};

export default class CanvasMindMap extends Plugin {
	settings: MindMapSettings;
	settingTab: MindMapSettingTab;
	private canvasPatched = false;
	private nodePatched = false;
	private editorPatched = false;

	async onload() {
		await this.registerSettings();
		this.registerCommands();
		this.registerDomEvent(window, 'keydown', (e: KeyboardEvent) => this.handleKeydown(e), true);
		this.registerEvent(
			this.app.workspace.on('window-open', (_win: any, windowEl: Window) => {
				this.registerDomEvent(windowEl, 'keydown', (e: KeyboardEvent) => this.handleKeydown(e), true);
			})
		);
		this.patchCanvas();
		this.patchMarkdownFileInfo();
		this.patchCanvasNode();
	}

	onunload() {
	}

	async registerSettings() {
		await this.loadSettings();
		this.settingTab = new MindMapSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);
	}

	private getActiveCanvas(): Canvas | null {
		const canvasView = this.app.workspace.getActiveViewOfType(ItemView);
		if (canvasView?.getViewType() !== "canvas") return null;
		// @ts-ignore
		return canvasView.canvas || null;
	}

	private findCanvasForEvent(e: KeyboardEvent, doc: Document): { canvas: Canvas; viewContainer: HTMLElement | null } | null {
		const leaves = this.app.workspace.getLeavesOfType("canvas");
		const target = e.target;

		if (target instanceof Node) {
			for (let i = 0; i < leaves.length; i++) {
				const view = leaves[i].view as any;
				const canvas = view?.canvas as Canvas | undefined;
				if (!canvas) continue;
				const viewContainer = (view?.containerEl as HTMLElement | undefined) || null;
				if ((viewContainer && viewContainer.contains(target)) || canvas.wrapperEl?.contains(target)) {
					return { canvas, viewContainer };
				}
			}

			if (target === doc.body) {
				const activeCanvas = this.getActiveCanvas();
				if (activeCanvas) {
					return {
						canvas: activeCanvas,
						viewContainer: ((activeCanvas.view as any)?.containerEl as HTMLElement | undefined) || null,
					};
				}
			}
			return null;
		}

		return null;
	}

	private handleKeydown(e: KeyboardEvent) {
		const doc = (e.target instanceof Node && e.target.ownerDocument) || document;
		if (hasVisibleElement('.modal-container', doc)) return;

		const match = this.findCanvasForEvent(e, doc);
		if (!match || !match.canvas || match.canvas.readonly) return;

		const canvas = match.canvas;
		const inNodeEditor = isTargetInsideCanvasNodeEditor(e.target);
		const editingNode = findEditingNode(canvas, e.target, inNodeEditor);

		// Branch A: Edit Mode
		if (inNodeEditor || editingNode) {
			if (e.isComposing || e.keyCode === 229) return;
			if (hasVisibleElement('.suggestion-container', doc)) return;

			if (
				matchHotkey(e, this.settings.hotkeys.exitEdit) ||
				(e.key === 'Escape' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey)
			) {
				e.preventDefault();
				e.stopPropagation();
				e.stopImmediatePropagation();
				exitNodeEditing(canvas, editingNode, doc);
				return;
			}

			// Never fall through to select-mode shortcuts while editing
			return;
		}

		// Branch B: Select Mode
		if (e.isComposing || e.keyCode === 229) return;
		if (isInputElementOutsideNode(e.target)) return;

		const selection = canvas.selection;
		if (selection.size !== 1) return;

		const selectedNode = selection.values().next().value as CanvasNode;
		if (!selectedNode) return;

		if (matchHotkey(e, this.settings.hotkeys.createChild)) {
			e.preventDefault();
			e.stopPropagation();
			createChildNode(canvas, false).then((node) => {
				if (node?.id) {
					selectCreatedNode(canvas, node.id, this.settings.create.autoEditNewNode);
				}
			});
			return;
		}

		if (matchHotkey(e, this.settings.hotkeys.createSibling)) {
			e.preventDefault();
			e.stopPropagation();
			createSiblingNode(canvas, false).then((node) => {
				if (node?.id) {
					selectCreatedNode(canvas, node.id, this.settings.create.autoEditNewNode);
				}
			});
			return;
		}

		if (matchHotkey(e, this.settings.hotkeys.editNode)) {
			if (isEditableNode(selectedNode)) {
				e.preventDefault();
				e.stopPropagation();
				selectedNode.startEditing?.();
			}
			return;
		}

		const direction = getArrowDirection(e.key);
		if (direction) {
			if (this.settings.create.createFloat && matchModifierOnly(e, 'Mod')) {
				e.preventDefault();
				e.stopPropagation();
				createDirectionalConnectedNode(canvas, direction, this.settings.create.autoEditNewNode);
				return;
			}

			if (this.settings.navigate.useNavigate && matchModifierOnly(e, this.settings.navigate.modifierKey)) {
				e.preventDefault();
				e.stopPropagation();
				navigate(canvas, direction);
				return;
			}
		}
	}

	registerCommands() {
		const lang = this.settings.language;

		this.addCommand({
			id: 'split-heading-into-mindmap',
			name: t(lang, 'cmdSplitHeading'),
			checkCallback: (checking: boolean) => {
				const canvas = this.getActiveCanvas();
				if (canvas) {
					if (!checking) {
						const currentSelection = canvas.selection;
						if (currentSelection.size !== 1) return;

						const currentSelectionItem: any = currentSelection.values().next().value;
						if (!currentSelectionItem?.filePath) return;

						const currentSelectionItemFile = currentSelectionItem.file as TFile;
						if (currentSelectionItemFile.extension !== "md") return;

						const currentFileHeadings = this.app.metadataCache.getFileCache(currentSelectionItemFile)?.headings;
						if (!currentFileHeadings) return;

						const currentFileHeadingH1 = currentFileHeadings.filter((heading: { level: number; heading: string }) => heading.level === 1);
						if (currentFileHeadingH1.length === 0) return;

						const nodeGroupHeight = (currentSelectionItem.height * 0.6 + 20) * currentFileHeadingH1.length;
						const direction = -1;
						const nodeGroupY = currentSelectionItem.y + currentSelectionItem.height / 2 + (nodeGroupHeight / 2) * direction;

						currentFileHeadingH1.forEach((item: { heading: string }, index: number) => {
							createChildFileNode(
								canvas,
								currentSelectionItem,
								currentSelectionItemFile,
								"#" + item.heading,
								nodeGroupY - direction * (currentSelectionItem.height * 0.6 + 20) * index
							);
						});
					}
					return true;
				}
			}
		});

		this.addCommand({
			id: 'create-floating-node',
			name: t(lang, 'cmdCreateFloating'),
			checkCallback: (checking: boolean) => {
				const canvas = this.getActiveCanvas();
				if (canvas) {
					if (!checking) {
						// @ts-ignore
						const node = canvas.createTextNode({
							pos: {
								x: 0,
								y: 0,
								height: 500,
								width: 400
							},
							size: {
								x: 0,
								y: 0,
								height: 500,
								width: 400
							},
							text: "",
							focus: this.settings.create.autoEditNewNode,
							save: true,
						});

						// @ts-ignore
						canvas.addNode(node);
						canvas.requestSave();
						if (!node?.id) return;

						selectCreatedNode(canvas, node.id, this.settings.create.autoEditNewNode);
					}
					return true;
				}
			}
		});

		this.addCommand({
			id: 'create-child-node',
			name: t(lang, 'cmdCreateChild'),
			checkCallback: (checking: boolean) => {
				const canvas = this.getActiveCanvas();
				if (canvas) {
					if (!checking) {
						createChildNode(canvas, true).then((node) => {
							if (!node?.id) return;
							selectCreatedNode(canvas, node.id, this.settings.create.autoEditNewNode);
						});
					}
					return true;
				}
			}
		});

		this.addCommand({
			id: 'create-sibling-node',
			name: t(lang, 'cmdCreateSibling'),
			checkCallback: (checking: boolean) => {
				const canvas = this.getActiveCanvas();
				if (canvas) {
					if (!checking) {
						createSiblingNode(canvas, true).then((node) => {
							if (!node?.id) return;
							selectCreatedNode(canvas, node.id, this.settings.create.autoEditNewNode);
						});
					}
					return true;
				}
			}
		});

		this.addCommand({
			id: 'edit-current-node',
			name: t(lang, 'cmdEditNode'),
			checkCallback: (checking: boolean) => {
				const canvas = this.getActiveCanvas();
				if (canvas) {
					if (!checking) {
						if (canvas.selection.size !== 1) return;
						const node = canvas.selection.values().next().value as CanvasNode;
						if (!node || isNodeEditing(node)) return;
						if (isEditableNode(node)) {
							node.startEditing?.();
						}
					}
					return true;
				}
			}
		});
	}

	patchCanvas() {
		const patchCanvasImpl = () => {
			if (this.canvasPatched) return true;

			const self = this;
			const leaves = this.app.workspace.getLeavesOfType("canvas");
			const canvasView = leaves.first()?.view;
			// @ts-ignore
			const canvas = canvasView?.canvas as Canvas | undefined;

			if (!canvasView || !canvas) return false;
			const patchCanvasView = canvas.constructor;

			const uninstaller = around(patchCanvasView.prototype, {
				createTextNode: (next: any) =>
					function (options: any, ...rest: any[]) {
						const shouldAutoEdit = self.settings.create.autoEditNewNode;
						const modifiedOptions = (!shouldAutoEdit && options && typeof options === 'object')
							? { ...options, focus: false }
							: options;
						const node = next.call(this, modifiedOptions, ...rest);

						if (!shouldAutoEdit && node) {
							this.selectOnly?.(node);
							this.wrapperEl?.focus();
							setTimeout(() => {
								if (!self.settings.create.autoEditNewNode && isNodeEditing(node)) {
									exitNodeEditing(this, node);
								}
							}, 0);
						}

						return node;
					},
				onKeydown: (next: any) =>
					async function (e: KeyboardEvent) {
						if (e.key === "Backspace" || e.key === "Delete") {
							if (this.selection.size !== 1) {
								return next.call(this, e);
							}
							const childNode = this.selection.entries().next().value[1] as CanvasNode;
							if (!childNode || isNodeEditing(childNode)) {
								return next.call(this, e);
							}

							const edges = this.getEdgesForNode(childNode).filter((item: CanvasEdge) => {
								return item.to.node.id === childNode.id;
							});
							if (edges.length === 0) {
								return next.call(this, e);
							}

							const parentNode = edges[0].from.node;

							// Determine adjacent sibling to select after deletion (XMind style)
							const siblingsBefore = this.getEdgesForNode(parentNode)
								.filter((item: CanvasEdge) => item.from.node.id === parentNode.id && item.to.side === "left")
								.map((item: CanvasEdge) => item.to.node)
								.sort((a: CanvasNode, b: CanvasNode) => a.y - b.y);
							const deletedIndex = siblingsBefore.findIndex((n: CanvasNode) => n.id === childNode.id);
							let targetAfterDelete: CanvasNode = parentNode;
							if (deletedIndex !== -1 && siblingsBefore.length > 1) {
								targetAfterDelete = deletedIndex > 0
									? siblingsBefore[deletedIndex - 1]
									: siblingsBefore[deletedIndex + 1];
							}

							next.call(this, e);

							let wholeHeight = 0;
							const parentEdges = this.getEdgesForNode(parentNode).filter((item: CanvasEdge) => {
								return (item.from.node.id === parentNode.id && item.to.side === "left");
							});

							const allnodes: CanvasNode[] = [];
							for (let i = 0; i < parentEdges.length; i++) {
								const node = parentEdges[i].to.node;
								allnodes.push(node);
								wholeHeight += (node.height + 20);
							}
							allnodes.sort((a: CanvasNode, b: CanvasNode) => a.y - b.y);

							// Re-layout remaining sibling nodes if this looks like a mindmap branch
							if (allnodes.length > 1 && allnodes[0].x === allnodes[1].x) {
								let preNode: CanvasNode | undefined;
								for (let i = 0; i < allnodes.length; i++) {
									const tempNode = allnodes[i];
									if (i === 0 || !preNode) {
										tempNode.moveTo({
											x: childNode.x,
											y: parentNode.y + parentNode.height / 2 - (wholeHeight / 2)
										});
									} else {
										tempNode.moveTo({
											x: childNode.x,
											y: preNode.y + preNode.height + 20
										});
									}
									preNode = tempNode;
								}
							}

							this.requestSave();

							const nextSelected = this.nodes?.get(targetAfterDelete.id) || this.nodes?.get(parentNode.id);
							if (nextSelected) {
								this.selectOnly(nextSelected);
								this.zoomToSelection();
								this.wrapperEl?.focus();
							}

							return;
						}

						return next.call(this, e);
					},
			});

			this.register(uninstaller);

			this.canvasPatched = true;
			console.log("Obsidian-Canvas-MindMap: canvas view patched");
			return true;
		};

		this.app.workspace.onLayoutReady(() => {
			if (!patchCanvasImpl()) {
				const evt = this.app.workspace.on("layout-change", () => {
					patchCanvasImpl() && this.app.workspace.offref(evt);
				});
				this.registerEvent(evt);
			}
		});
	}

	patchCanvasNode() {
		const patchNode = () => {
			if (this.nodePatched) return true;

			const canvasView = this.app.workspace.getLeavesOfType("canvas").first()?.view;
			// @ts-ignore
			const canvas = canvasView?.canvas;
			if (!canvas) return false;

			const node = Array.from(canvas.nodes).first();
			if (!node) return false;

			// @ts-ignore
			const nodeInstance = node[1];

			const uninstaller = around(nodeInstance.constructor.prototype, {
				setColor: (next: any) =>
					function (e: any, t: any) {
						next.call(this, e, t);
						this.canvas.getEdgesForNode(this).forEach((edge: any) => {
							if (edge.from.node === this) {
								edge.setColor(e, true);
								edge.render();
							}
						});
						canvas.requestSave();
					},
			});
			this.register(uninstaller);

			this.nodePatched = true;
			console.log("Obsidian-Canvas-MindMap: canvas node patched");
			return true;
		};

		this.app.workspace.onLayoutReady(() => {
			if (!patchNode()) {
				const evt = this.app.workspace.on("layout-change", () => {
					patchNode() && this.app.workspace.offref(evt);
				});
				this.registerEvent(evt);
			}
		});
	}

	patchMarkdownFileInfo() {
		const patchEditor = () => {
			if (this.editorPatched) return true;

			const editorInfo = this.app.workspace.activeEditor;
			if (!editorInfo) return false;
			if (!editorInfo.containerEl || editorInfo.containerEl.closest('.common-editor-inputer')) return false;

			const patchEditorInfo = editorInfo.constructor;

			const uninstaller = around(patchEditorInfo.prototype, {
				showPreview: (next: any) =>
					function (e: any) {
						next.call(this, e);
						if (e) {
							this.node?.canvas.wrapperEl.focus();
							this.node?.setIsEditing(false);
						}
					},
			});
			this.register(uninstaller);

			this.editorPatched = true;
			console.log("Obsidian-Canvas-MindMap: markdown file info patched");
			return true;
		};

		this.app.workspace.onLayoutReady(() => {
			if (!patchEditor()) {
				const evt = this.app.workspace.on("file-open", () => {
					setTimeout(() => {
						patchEditor() && this.app.workspace.offref(evt);
					}, 100);
				});
				this.registerEvent(evt);
			}
		});
	}

	public async loadSettings(): Promise<void> {
		this.settings = mergeSettings(await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
