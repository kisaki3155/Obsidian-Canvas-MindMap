import { App, debounce, PluginSettingTab, Setting } from "obsidian";
import CanvasMindMap from "./canvasMindMap";
import {
	cloneHotkey,
	eventToHotkey,
	formatHotkey,
	HotkeyConfig,
	hotkeysEqual,
	isValidHotkeyConfig,
} from "./hotkeys";
import { detectDefaultLanguage, Language, t, TranslationKey } from "./i18n";

export type NavigationModifier = 'None' | 'Alt' | 'Mod' | 'Shift';
export type HotkeyActionKey = 'createChild' | 'createSibling' | 'editNode' | 'exitEdit';

const SELECT_MODE_HOTKEY_KEYS: HotkeyActionKey[] = ['createChild', 'createSibling', 'editNode'];
const VALID_NAV_MODIFIERS: NavigationModifier[] = ['None', 'Alt', 'Mod', 'Shift'];

export interface MindMapSettings {
	language: Language;
	hotkeys: {
		createChild: HotkeyConfig;
		createSibling: HotkeyConfig;
		editNode: HotkeyConfig;
		exitEdit: HotkeyConfig;
	};
	navigate: {
		useNavigate: boolean;
		modifierKey: NavigationModifier;
	};
	create: {
		createFloat: boolean;
		autoEditNewNode: boolean;
		childDirection: string;
		siblingWidth: number;
		siblingHeight: number;
	};
	layout: {
		direction: 'TB' | 'BT' | 'LR' | 'RL';
		autoHeight: boolean;
		autoLayout: boolean;
		autoLayoutDirection: 'TB' | 'BT' | 'LR' | 'RL';
	};
	advanced: {
		transferToCommands: boolean;
	};
}

export const DEFAULT_SETTINGS: MindMapSettings = {
	language: detectDefaultLanguage(),
	hotkeys: {
		createChild: { modifiers: [], key: 'Tab' },
		createSibling: { modifiers: [], key: 'Enter' },
		editNode: { modifiers: [], key: 'Space' },
		exitEdit: { modifiers: [], key: 'Enter' },
	},
	navigate: {
		useNavigate: true,
		modifierKey: 'None',
	},
	create: {
		createFloat: true,
		autoEditNewNode: false,
		childDirection: 'right',
		siblingWidth: 200,
		siblingHeight: 100,
	},
	layout: {
		direction: 'LR',
		autoLayout: true,
		autoLayoutDirection: 'LR',
		autoHeight: true,
	},
	advanced: {
		transferToCommands: false,
	},
};

function cloneDefaultSettings(): MindMapSettings {
	return {
		language: detectDefaultLanguage(),
		hotkeys: {
			createChild: cloneHotkey(DEFAULT_SETTINGS.hotkeys.createChild),
			createSibling: cloneHotkey(DEFAULT_SETTINGS.hotkeys.createSibling),
			editNode: cloneHotkey(DEFAULT_SETTINGS.hotkeys.editNode),
			exitEdit: cloneHotkey(DEFAULT_SETTINGS.hotkeys.exitEdit),
		},
		navigate: {
			useNavigate: DEFAULT_SETTINGS.navigate.useNavigate,
			modifierKey: DEFAULT_SETTINGS.navigate.modifierKey,
		},
		create: {
			createFloat: DEFAULT_SETTINGS.create.createFloat,
			autoEditNewNode: DEFAULT_SETTINGS.create.autoEditNewNode,
			childDirection: DEFAULT_SETTINGS.create.childDirection,
			siblingWidth: DEFAULT_SETTINGS.create.siblingWidth,
			siblingHeight: DEFAULT_SETTINGS.create.siblingHeight,
		},
		layout: {
			direction: DEFAULT_SETTINGS.layout.direction,
			autoHeight: DEFAULT_SETTINGS.layout.autoHeight,
			autoLayout: DEFAULT_SETTINGS.layout.autoLayout,
			autoLayoutDirection: DEFAULT_SETTINGS.layout.autoLayoutDirection,
		},
		advanced: {
			transferToCommands: DEFAULT_SETTINGS.advanced.transferToCommands,
		},
	};
}

function normalizeNavigationModifier(raw: unknown): NavigationModifier {
	if (typeof raw === 'string' && VALID_NAV_MODIFIERS.includes(raw as NavigationModifier)) {
		return raw as NavigationModifier;
	}
	if (Array.isArray(raw)) {
		if (raw.length === 0) {
			return 'None';
		}
		const first = raw[0];
		if (typeof first === 'string' && VALID_NAV_MODIFIERS.includes(first as NavigationModifier)) {
			return first as NavigationModifier;
		}
	}
	return DEFAULT_SETTINGS.navigate.modifierKey;
}

export function mergeSettings(loaded: unknown): MindMapSettings {
	const merged = cloneDefaultSettings();
	if (!loaded || typeof loaded !== 'object') {
		return merged;
	}

	const data = loaded as Record<string, any>;

	if (data.language === 'en' || data.language === 'zh') {
		merged.language = data.language;
	}

	if (data.hotkeys && typeof data.hotkeys === 'object') {
		const keys: HotkeyActionKey[] = ['createChild', 'createSibling', 'editNode', 'exitEdit'];
		for (const k of keys) {
			if (isValidHotkeyConfig(data.hotkeys[k])) {
				merged.hotkeys[k] = cloneHotkey(data.hotkeys[k]);
			}
		}
	}

	if (data.navigate && typeof data.navigate === 'object') {
		if (typeof data.navigate.useNavigate === 'boolean') {
			merged.navigate.useNavigate = data.navigate.useNavigate;
		}
		if ('modifierKey' in data.navigate) {
			merged.navigate.modifierKey = normalizeNavigationModifier(data.navigate.modifierKey);
		}
	}

	if (data.create && typeof data.create === 'object') {
		if (typeof data.create.createFloat === 'boolean') {
			merged.create.createFloat = data.create.createFloat;
		}
		if (typeof data.create.autoEditNewNode === 'boolean') {
			merged.create.autoEditNewNode = data.create.autoEditNewNode;
		}
		if (typeof data.create.childDirection === 'string') {
			merged.create.childDirection = data.create.childDirection;
		}
		if (typeof data.create.siblingWidth === 'number') {
			merged.create.siblingWidth = data.create.siblingWidth;
		}
		if (typeof data.create.siblingHeight === 'number') {
			merged.create.siblingHeight = data.create.siblingHeight;
		}
	}

	if (data.layout && typeof data.layout === 'object') {
		if (data.layout.direction === 'TB' || data.layout.direction === 'BT' || data.layout.direction === 'LR' || data.layout.direction === 'RL') {
			merged.layout.direction = data.layout.direction;
		}
		if (typeof data.layout.autoHeight === 'boolean') {
			merged.layout.autoHeight = data.layout.autoHeight;
		}
		if (typeof data.layout.autoLayout === 'boolean') {
			merged.layout.autoLayout = data.layout.autoLayout;
		}
		if (data.layout.autoLayoutDirection === 'TB' || data.layout.autoLayoutDirection === 'BT' || data.layout.autoLayoutDirection === 'LR' || data.layout.autoLayoutDirection === 'RL') {
			merged.layout.autoLayoutDirection = data.layout.autoLayoutDirection;
		}
	}

	if (data.advanced && typeof data.advanced === 'object') {
		if (typeof data.advanced.transferToCommands === 'boolean') {
			merged.advanced.transferToCommands = data.advanced.transferToCommands;
		}
	}

	return merged;
}

export class MindMapSettingTab extends PluginSettingTab {
	plugin: CanvasMindMap;
	private recordingAction: HotkeyActionKey | null = null;
	private activeRecorderCleanup: (() => void) | null = null;

	applySettingsUpdate = debounce(
		async () => {
			await this.plugin.saveSettings();
		},
		200,
		true,
	);

	constructor(app: App, plugin: CanvasMindMap) {
		super(app, plugin);
		this.plugin = plugin;
	}

	hide(): void {
		this.stopRecording();
	}

	private stopRecording(): void {
		if (this.activeRecorderCleanup) {
			this.activeRecorderCleanup();
			this.activeRecorderCleanup = null;
		}
		this.recordingAction = null;
	}

	private hasSelectModeConflict(action: HotkeyActionKey): boolean {
		if (!SELECT_MODE_HOTKEY_KEYS.includes(action)) {
			return false;
		}
		const target = this.plugin.settings.hotkeys[action];
		for (const other of SELECT_MODE_HOTKEY_KEYS) {
			if (other === action) continue;
			if (hotkeysEqual(target, this.plugin.settings.hotkeys[other])) {
				return true;
			}
		}
		return false;
	}

	display(): void {
		this.stopRecording();

		const { containerEl } = this;
		const settings = this.plugin.settings;
		const lang = settings.language;

		containerEl.empty();

		containerEl.createEl('h2', { text: t(lang, 'pluginTitle') });

		// General (Language)
		containerEl.createEl('h3', { text: t(lang, 'sectionGeneral') });
		new Setting(containerEl)
			.setName(t(lang, 'languageName'))
			.setDesc(t(lang, 'languageDesc'))
			.addDropdown((dropdown) => {
				dropdown.addOption('en', t(lang, 'languageEn'));
				dropdown.addOption('zh', t(lang, 'languageZh'));
				dropdown.setValue(lang);
				dropdown.onChange(async (value) => {
					settings.language = value === 'zh' ? 'zh' : 'en';
					await this.plugin.saveSettings();
					this.display();
				});
			});

		// Hotkeys
		containerEl.createEl('h3', { text: t(lang, 'sectionHotkeys') });
		this.addHotkeySetting(containerEl, 'createChild', 'hotkeyCreateChildName', 'hotkeyCreateChildDesc');
		this.addHotkeySetting(containerEl, 'createSibling', 'hotkeyCreateSiblingName', 'hotkeyCreateSiblingDesc');
		this.addHotkeySetting(containerEl, 'editNode', 'hotkeyEditNodeName', 'hotkeyEditNodeDesc');
		this.addHotkeySetting(containerEl, 'exitEdit', 'hotkeyExitEditName', 'hotkeyExitEditDesc');

		// Interaction (XMind Style)
		containerEl.createEl('h3', { text: t(lang, 'sectionInteraction') });
		new Setting(containerEl)
			.setName(t(lang, 'autoEditNewNodeName'))
			.setDesc(t(lang, 'autoEditNewNodeDesc'))
			.addToggle((toggle) => {
				toggle.setValue(settings.create.autoEditNewNode);
				toggle.onChange((value) => {
					settings.create.autoEditNewNode = value;
					this.applySettingsUpdate();
				});
			});

		// Navigation
		containerEl.createEl('h3', { text: t(lang, 'sectionNavigation') });
		new Setting(containerEl)
			.setName(t(lang, 'useNavigateName'))
			.setDesc(t(lang, 'useNavigateDesc'))
			.addToggle((toggle) => {
				toggle.setValue(settings.navigate.useNavigate);
				toggle.onChange(async (value) => {
					settings.navigate.useNavigate = value;
					await this.plugin.saveSettings();
					this.display();
				});
			});

		if (settings.navigate.useNavigate) {
			new Setting(containerEl)
				.setName(t(lang, 'navigateModifierName'))
				.setDesc(t(lang, 'navigateModifierDesc'))
				.addDropdown((dropdown) => {
					dropdown.addOption('None', t(lang, 'modifierNone'));
					dropdown.addOption('Alt', t(lang, 'modifierAlt'));
					dropdown.addOption('Mod', t(lang, 'modifierMod'));
					dropdown.addOption('Shift', t(lang, 'modifierShift'));
					dropdown.setValue(settings.navigate.modifierKey);
					dropdown.onChange((value) => {
						settings.navigate.modifierKey = normalizeNavigationModifier(value);
						this.applySettingsUpdate();
					});
				});
		}

		// Floating Nodes
		containerEl.createEl('h3', { text: t(lang, 'sectionFloating') });
		new Setting(containerEl)
			.setName(t(lang, 'createFloatName'))
			.setDesc(t(lang, 'createFloatDesc'))
			.addToggle((toggle) => {
				toggle.setValue(settings.create.createFloat);
				toggle.onChange((value) => {
					settings.create.createFloat = value;
					this.applySettingsUpdate();
				});
			});

		// Donate
		new Setting(containerEl)
			.setName(t(lang, 'donateName'))
			.setDesc(t(lang, 'donateDesc'))
			.addButton((bt) => {
				bt.buttonEl.outerHTML = `<a href="https://www.buymeacoffee.com/boninall"><img src="https://img.buymeacoffee.com/button-api/?text=Buy me a coffee&emoji=&slug=boninall&button_colour=6495ED&font_colour=ffffff&font_family=Inter&outline_colour=000000&coffee_colour=FFDD00"></a>`;
			});
	}

	private addHotkeySetting(
		containerEl: HTMLElement,
		action: HotkeyActionKey,
		nameKey: TranslationKey,
		descKey: TranslationKey,
	): void {
		const lang = this.plugin.settings.language;
		const current = this.plugin.settings.hotkeys[action];
		const isConflict = this.hasSelectModeConflict(action);

		const setting = new Setting(containerEl)
			.setName(t(lang, nameKey))
			.setDesc(t(lang, descKey));

		if (isConflict) {
			setting.descEl.createEl('div', {
				cls: 'cmm-hotkey-conflict',
				text: t(lang, 'hotkeyConflictWarning'),
			});
		}

		const controlWrap = setting.controlEl.createDiv({ cls: 'cmm-hotkey-control' });

		const badgeEl = controlWrap.createEl('kbd', {
			cls: 'cmm-hotkey-badge',
			text: formatHotkey(current) || t(lang, 'hotkeyUnbound'),
		});
		if (isConflict) {
			badgeEl.addClass('is-conflict');
		}

		const recordBtn = controlWrap.createEl('button', {
			cls: 'cmm-hotkey-btn',
			text: t(lang, 'hotkeyRecordBtn'),
		});

		const cancelBtn = controlWrap.createEl('button', {
			cls: 'cmm-hotkey-btn cmm-hotkey-cancel',
			text: t(lang, 'hotkeyCancelBtn'),
		});
		cancelBtn.style.display = 'none';

		const resetRecordingUI = () => {
			recordBtn.setText(t(lang, 'hotkeyRecordBtn'));
			recordBtn.removeClass('is-active');
			badgeEl.removeClass('cmm-hotkey-recording');
			badgeEl.setText(formatHotkey(this.plugin.settings.hotkeys[action]) || t(lang, 'hotkeyUnbound'));
			cancelBtn.style.display = 'none';
		};

		const startRecording = () => {
			const wasSameAction = this.recordingAction === action;
			this.stopRecording();
			if (wasSameAction) {
				return;
			}

			this.recordingAction = action;
			recordBtn.setText(t(lang, 'hotkeyRecordingText'));
			recordBtn.addClass('is-active');
			badgeEl.addClass('cmm-hotkey-recording');
			badgeEl.setText(t(lang, 'hotkeyRecordingText'));
			cancelBtn.style.display = '';

			const onKeyDown = async (ev: KeyboardEvent) => {
				ev.preventDefault();
				ev.stopPropagation();

				if (ev.key === 'Escape' && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
					this.stopRecording();
					return;
				}

				const parsed = eventToHotkey(ev);
				if (!parsed) {
					return;
				}

				this.plugin.settings.hotkeys[action] = parsed;
				this.stopRecording();
				await this.plugin.saveSettings();
				this.display();
			};

			const onPointerDown = (ev: MouseEvent) => {
				const target = ev.target as Node | null;
				if (target && (recordBtn.contains(target) || cancelBtn.contains(target))) {
					return;
				}
				this.stopRecording();
			};

			window.addEventListener('keydown', onKeyDown, true);
			window.addEventListener('mousedown', onPointerDown, true);

			this.activeRecorderCleanup = () => {
				window.removeEventListener('keydown', onKeyDown, true);
				window.removeEventListener('mousedown', onPointerDown, true);
				resetRecordingUI();
			};
		};

		recordBtn.addEventListener('click', (ev) => {
			ev.preventDefault();
			startRecording();
		});

		cancelBtn.addEventListener('click', (ev) => {
			ev.preventDefault();
			this.stopRecording();
		});

		setting.addExtraButton((btn) => {
			btn.setIcon('rotate-ccw')
				.setTooltip(t(lang, 'hotkeyResetBtn'))
				.onClick(async () => {
					this.stopRecording();
					this.plugin.settings.hotkeys[action] = cloneHotkey(DEFAULT_SETTINGS.hotkeys[action]);
					await this.plugin.saveSettings();
					this.display();
				});
		});
	}
}
