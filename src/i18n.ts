export type Language = 'en' | 'zh';

export interface TranslationSchema {
	pluginTitle: string;

	// Section headings
	sectionGeneral: string;
	sectionHotkeys: string;
	sectionInteraction: string;
	sectionNavigation: string;
	sectionFloating: string;

	// Language setting
	languageName: string;
	languageDesc: string;
	languageEn: string;
	languageZh: string;

	// Hotkey settings
	hotkeyCreateChildName: string;
	hotkeyCreateChildDesc: string;
	hotkeyCreateSiblingName: string;
	hotkeyCreateSiblingDesc: string;
	hotkeyEditNodeName: string;
	hotkeyEditNodeDesc: string;
	hotkeyExitEditName: string;
	hotkeyExitEditDesc: string;

	// Hotkey recorder UI
	hotkeyRecordBtn: string;
	hotkeyRecordingText: string;
	hotkeyCancelBtn: string;
	hotkeyResetBtn: string;
	hotkeyConflictWarning: string;
	hotkeyUnbound: string;

	// Interaction settings
	autoEditNewNodeName: string;
	autoEditNewNodeDesc: string;

	// Navigation settings
	useNavigateName: string;
	useNavigateDesc: string;
	navigateModifierName: string;
	navigateModifierDesc: string;
	modifierNone: string;
	modifierAlt: string;
	modifierMod: string;
	modifierShift: string;

	// Floating node settings
	createFloatName: string;
	createFloatDesc: string;

	// Donate
	donateName: string;
	donateDesc: string;

	// Commands
	cmdSplitHeading: string;
	cmdCreateFloating: string;
	cmdCreateChild: string;
	cmdCreateSibling: string;
	cmdEditNode: string;
}

export type TranslationKey = keyof TranslationSchema;

export const translations: Record<Language, TranslationSchema> = {
	en: {
		pluginTitle: 'Canvas MindMap',

		sectionGeneral: 'General',
		sectionHotkeys: 'Hotkeys',
		sectionInteraction: 'Interaction (XMind Style)',
		sectionNavigation: 'Navigation',
		sectionFloating: 'Directional Nodes',

		languageName: 'Language',
		languageDesc: 'Choose the display language for plugin settings.',
		languageEn: 'English',
		languageZh: '简体中文',

		hotkeyCreateChildName: 'Create Child Node',
		hotkeyCreateChildDesc: 'Triggered only when a node is selected (not editing). In edit mode, Tab keeps its normal indent behavior.',
		hotkeyCreateSiblingName: 'Create Sibling Node',
		hotkeyCreateSiblingDesc: 'Triggered only when a node is selected (not editing). In edit mode, Enter exits editing instead.',
		hotkeyEditNodeName: 'Edit Current Node',
		hotkeyEditNodeDesc: 'Enter edit mode for the currently selected node.',
		hotkeyExitEditName: 'Exit Edit Mode',
		hotkeyExitEditDesc: 'Exit edit mode and return to node selection. Shift+Enter always inserts a newline, and Esc also exits edit mode.',

		hotkeyRecordBtn: 'Set',
		hotkeyRecordingText: 'Press key...',
		hotkeyCancelBtn: 'Cancel',
		hotkeyResetBtn: 'Reset to default',
		hotkeyConflictWarning: 'Conflict with another select-mode hotkey',
		hotkeyUnbound: 'None',

		autoEditNewNodeName: 'Auto-edit newly created node',
		autoEditNewNodeDesc: 'Off by default (XMind style): creating a node (via shortcut or double-clicking the canvas) selects it without entering edit mode. Turn on to start editing immediately.',

		useNavigateName: 'Enable arrow-key navigation',
		useNavigateDesc: 'Navigate between connected mind map nodes (parent, child, siblings) or nearby nodes using arrow keys.',
		navigateModifierName: 'Navigation modifier key',
		navigateModifierDesc: 'Modifier required with arrow keys when navigating in select mode. Choose "None" for plain arrow navigation (XMind style).',
		modifierNone: 'None',
		modifierAlt: 'Alt / Option',
		modifierMod: 'Mod (Ctrl / Cmd)',
		modifierShift: 'Shift',

		createFloatName: 'Create directional connected node',
		createFloatDesc: 'Use Ctrl/Cmd + Arrow keys to create a connected node in that direction with automatic collision avoidance.',

		donateName: 'Donate',
		donateDesc: 'If you like this plugin, consider donating to support continued development:',

		cmdSplitHeading: 'Split Heading into mindmap based on H1',
		cmdCreateFloating: 'Create floating node',
		cmdCreateChild: 'Create child node',
		cmdCreateSibling: 'Create sibling node',
		cmdEditNode: 'Edit current node',
	},
	zh: {
		pluginTitle: 'Canvas MindMap 思维导图',

		sectionGeneral: '通用设置',
		sectionHotkeys: '快捷键设置',
		sectionInteraction: '交互方式（XMind 风格）',
		sectionNavigation: '节点导航',
		sectionFloating: '多方向节点',

		languageName: '语言 / Language',
		languageDesc: '选择插件设置界面的显示语言。',
		languageEn: 'English',
		languageZh: '简体中文',

		hotkeyCreateChildName: '创建子节点',
		hotkeyCreateChildDesc: '仅在选中节点（非编辑状态）时生效。编辑节点时，Tab 保持原有的缩进功能。',
		hotkeyCreateSiblingName: '创建相邻节点',
		hotkeyCreateSiblingDesc: '仅在选中节点（非编辑状态）时生效。编辑节点时，Enter 用于退出编辑。',
		hotkeyEditNodeName: '编辑当前节点',
		hotkeyEditNodeDesc: '选中节点后，按下该键进入编辑模式。',
		hotkeyExitEditName: '退出节点编辑',
		hotkeyExitEditDesc: '在编辑模式中退出编辑并保持选中当前节点。Shift+Enter 始终用于换行，Esc 也可退出编辑。',

		hotkeyRecordBtn: '设置',
		hotkeyRecordingText: '请按下快捷键...',
		hotkeyCancelBtn: '取消',
		hotkeyResetBtn: '重置为默认',
		hotkeyConflictWarning: '与其他选中模式快捷键冲突',
		hotkeyUnbound: '未设置',

		autoEditNewNodeName: '创建新节点后自动进入编辑',
		autoEditNewNodeDesc: '默认关闭（XMind 风格）：通过快捷键或双击画布创建新节点后仅选中它而不进入编辑模式。开启后将自动进入编辑。',

		useNavigateName: '启用方向键导航',
		useNavigateDesc: '使用方向键在思维导图的父节点、子节点、相邻节点或附近节点之间切换选中。',
		navigateModifierName: '导航修饰键',
		navigateModifierDesc: '选中节点时配合方向键使用的修饰键。选择「无」即可直接使用方向键导航（XMind 风格）。',
		modifierNone: '无',
		modifierAlt: 'Alt / Option',
		modifierMod: 'Mod (Ctrl / Cmd)',
		modifierShift: 'Shift',

		createFloatName: '启用多方向创建节点（带连接与自动避让）',
		createFloatDesc: '使用 Ctrl/Cmd + 方向键在四个方向创建带连接的新节点，并自动避让已有节点。',

		donateName: '赞赏支持',
		donateDesc: '如果你喜欢这个插件，欢迎请作者喝杯咖啡：',

		cmdSplitHeading: '根据 H1 标题拆分节点为思维导图',
		cmdCreateFloating: '创建浮动节点',
		cmdCreateChild: '创建子节点',
		cmdCreateSibling: '创建相邻节点',
		cmdEditNode: '编辑当前节点',
	},
};

export function detectDefaultLanguage(): Language {
	try {
		if (typeof window !== 'undefined' && window.localStorage) {
			const obsidianLang = window.localStorage.getItem('language');
			if (obsidianLang && obsidianLang.toLowerCase().indexOf('zh') === 0) {
				return 'zh';
			}
			if (obsidianLang) {
				return 'en';
			}
		}
	} catch {
		// Ignore storage access errors
	}

	try {
		if (typeof navigator !== 'undefined' && navigator.language) {
			return navigator.language.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
		}
	} catch {
		// Ignore navigator access errors
	}

	return 'en';
}

export function t(lang: Language, key: TranslationKey): string {
	const table = translations[lang] || translations.en;
	return table[key] || translations.en[key] || key;
}
