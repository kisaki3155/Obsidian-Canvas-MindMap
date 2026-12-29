import { Platform } from 'obsidian';

export type HotkeyModifier = 'Mod' | 'Ctrl' | 'Alt' | 'Shift';

export interface HotkeyConfig {
	modifiers: HotkeyModifier[];
	key: string; // Normalized: 'Tab', 'Enter', 'Space', 'Escape', 'F2', 'A'..'Z', '0'..'9', 'ArrowUp', etc.
}

const MODIFIER_ORDER: HotkeyModifier[] = ['Mod', 'Ctrl', 'Alt', 'Shift'];
const BARE_MODIFIER_KEYS = ['Shift', 'Control', 'Alt', 'Meta', 'OS'];

export function isMacOS(): boolean {
	try {
		if (Platform && typeof Platform.isMacOS === 'boolean') {
			return Platform.isMacOS;
		}
	} catch {
		// Fallback for non-Obsidian environments (e.g. Node unit tests)
	}
	if (typeof navigator !== 'undefined' && navigator.platform) {
		return /mac/i.test(navigator.platform);
	}
	return false;
}

export function normalizeEventKey(e: KeyboardEvent): string | null {
	const rawKey = e.key || '';
	const code = e.code || '';

	if (BARE_MODIFIER_KEYS.includes(rawKey)) {
		return null;
	}

	if (rawKey === ' ' || rawKey === 'Spacebar' || code === 'Space') {
		return 'Space';
	}

	// On macOS, Alt/Option + Letter/Digit produces special symbols in e.key.
	if (e.altKey) {
		const letterMatch = /^Key([A-Z])$/.exec(code);
		if (letterMatch) {
			return letterMatch[1];
		}
		const digitMatch = /^Digit([0-9])$/.exec(code);
		if (digitMatch) {
			return digitMatch[1];
		}
	}

	if (rawKey.length === 1) {
		return rawKey.toUpperCase();
	}

	return rawKey || null;
}

function canonicalizeModifiers(mods: HotkeyModifier[]): HotkeyModifier[] {
	const result: HotkeyModifier[] = [];
	for (const mod of MODIFIER_ORDER) {
		if (mods.includes(mod) && !result.includes(mod)) {
			result.push(mod);
		}
	}
	return result;
}

export function eventToHotkey(e: KeyboardEvent, mac: boolean = isMacOS()): HotkeyConfig | null {
	const key = normalizeEventKey(e);
	if (!key) {
		return null;
	}

	const mods: HotkeyModifier[] = [];
	if (mac) {
		if (e.metaKey) mods.push('Mod');
		if (e.ctrlKey) mods.push('Ctrl');
	} else {
		if (e.ctrlKey) mods.push('Mod');
	}
	if (e.altKey) mods.push('Alt');
	if (e.shiftKey) mods.push('Shift');

	return {
		modifiers: canonicalizeModifiers(mods),
		key,
	};
}

export function matchHotkey(e: KeyboardEvent, config: HotkeyConfig, mac: boolean = isMacOS()): boolean {
	if (!config || !config.key) {
		return false;
	}

	const key = normalizeEventKey(e);
	if (!key) {
		return false;
	}

	const expectedMods = config.modifiers || [];
	const wantMod = expectedMods.includes('Mod');
	const wantCtrl = expectedMods.includes('Ctrl');
	const wantAlt = expectedMods.includes('Alt');
	const wantShift = expectedMods.includes('Shift');

	let hasMod = false;
	let hasCtrl = false;
	if (mac) {
		hasMod = Boolean(e.metaKey);
		hasCtrl = Boolean(e.ctrlKey);
	} else {
		// On non-Mac, treat Ctrl as Mod (and also allow explicit Ctrl configs to match ctrlKey).
		if (wantCtrl && !wantMod) {
			hasCtrl = Boolean(e.ctrlKey);
			hasMod = false;
		} else {
			hasMod = Boolean(e.ctrlKey);
			hasCtrl = false;
		}
		if (e.metaKey) {
			return false;
		}
	}

	if (hasMod !== wantMod) return false;
	if (hasCtrl !== wantCtrl) return false;
	if (Boolean(e.altKey) !== wantAlt) return false;
	if (Boolean(e.shiftKey) !== wantShift) return false;

	return key.toLowerCase() === config.key.toLowerCase();
}

export function matchModifierOnly(
	e: KeyboardEvent,
	modifier: 'None' | HotkeyModifier,
	mac: boolean = isMacOS(),
): boolean {
	const hasMeta = Boolean(e.metaKey);
	const hasCtrl = Boolean(e.ctrlKey);
	const hasAlt = Boolean(e.altKey);
	const hasShift = Boolean(e.shiftKey);

	switch (modifier) {
		case 'None':
			return !hasMeta && !hasCtrl && !hasAlt && !hasShift;
		case 'Alt':
			return hasAlt && !hasMeta && !hasCtrl && !hasShift;
		case 'Shift':
			return hasShift && !hasMeta && !hasCtrl && !hasAlt;
		case 'Ctrl':
			return hasCtrl && !hasMeta && !hasAlt && !hasShift;
		case 'Mod':
			if (mac) {
				return hasMeta && !hasCtrl && !hasAlt && !hasShift;
			}
			return hasCtrl && !hasMeta && !hasAlt && !hasShift;
		default:
			return false;
	}
}

export function hotkeysEqual(a: HotkeyConfig, b: HotkeyConfig): boolean {
	if (!a || !b) return false;
	if (a.key.toLowerCase() !== b.key.toLowerCase()) return false;
	const modsA = canonicalizeModifiers(a.modifiers || []);
	const modsB = canonicalizeModifiers(b.modifiers || []);
	if (modsA.length !== modsB.length) return false;
	for (let i = 0; i < modsA.length; i++) {
		if (modsA[i] !== modsB[i]) return false;
	}
	return true;
}

export function cloneHotkey(config: HotkeyConfig): HotkeyConfig {
	return {
		modifiers: [...(config.modifiers || [])],
		key: config.key,
	};
}

export function isValidHotkeyConfig(value: unknown): value is HotkeyConfig {
	if (!value || typeof value !== 'object') return false;
	const obj = value as { modifiers?: unknown; key?: unknown };
	if (typeof obj.key !== 'string' || obj.key.length === 0) return false;
	if (!Array.isArray(obj.modifiers)) return false;
	return obj.modifiers.every((m) => m === 'Mod' || m === 'Ctrl' || m === 'Alt' || m === 'Shift');
}

export function formatHotkey(config: HotkeyConfig, mac: boolean = isMacOS()): string {
	if (!config || !config.key) {
		return '';
	}

	const parts: string[] = [];
	const mods = canonicalizeModifiers(config.modifiers || []);
	for (const mod of mods) {
		if (mac) {
			if (mod === 'Mod') parts.push('⌘');
			else if (mod === 'Ctrl') parts.push('⌃');
			else if (mod === 'Alt') parts.push('⌥');
			else if (mod === 'Shift') parts.push('⇧');
		} else {
			if (mod === 'Mod') parts.push('Ctrl');
			else if (mod === 'Ctrl') parts.push('Ctrl');
			else if (mod === 'Alt') parts.push('Alt');
			else if (mod === 'Shift') parts.push('Shift');
		}
	}

	let keyLabel = config.key;
	switch (config.key) {
		case 'ArrowUp':
			keyLabel = '↑';
			break;
		case 'ArrowDown':
			keyLabel = '↓';
			break;
		case 'ArrowLeft':
			keyLabel = '←';
			break;
		case 'ArrowRight':
			keyLabel = '→';
			break;
		case 'Escape':
			keyLabel = 'Esc';
			break;
		case ' ':
			keyLabel = 'Space';
			break;
	}

	parts.push(keyLabel);
	return parts.join(' + ');
}
