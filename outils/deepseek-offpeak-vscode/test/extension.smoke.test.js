'use strict';

/**
 * Test de fumee : charge l'extension avec un faux module `vscode`
 * (barre d'etat, detail, peinture de la barre d'etat, restauration).
 */

const assert = require('node:assert/strict');
const Module = require('node:module');

const state = {
  commands: {},
  warnings: [],
  colors: {}, // workbench.colorCustomizations (portee globale)
  snapshot: undefined, // globalState de l'extension
  paintStatusBar: true,
};

class FakeMarkdownString {
  constructor() {
    this.value = '';
  }
  appendMarkdown(text) {
    this.value += text;
    return this;
  }
}

const fakeVscode = {
  StatusBarAlignment: { Left: 1, Right: 2 },
  ConfigurationTarget: { Global: 1, Workspace: 2 },
  ThemeColor: class ThemeColor {
    constructor(id) {
      this.id = id;
    }
  },
  MarkdownString: FakeMarkdownString,
  window: {
    createStatusBarItem: () => {
      const item = {
        text: '',
        tooltip: undefined,
        backgroundColor: undefined,
        color: undefined,
        name: '',
        command: undefined,
        accessibilityInformation: undefined,
        visible: false,
        show() {
          this.visible = true;
        },
        dispose() {},
      };
      state.item = item;
      return item;
    },
    createOutputChannel: () => ({
      appendLine(line) {
        state.log = (state.log || '') + line + '\n';
      },
      show() {},
      dispose() {},
    }),
    showWarningMessage: async (message) => {
      state.warnings.push(message);
      return undefined;
    },
    showInformationMessage: async (message) => {
      state.info = message;
      return undefined;
    },
    showTextDocument: async () => undefined,
  },
  workspace: {
    getConfiguration: (section) => {
      if (section === 'workbench') {
        return {
          inspect: () => ({ globalValue: state.colors }),
          update: async (_key, value) => {
            state.colors = value;
          },
        };
      }
      return {
        get: (key, fallback) =>
          key === 'paintStatusBar' ? state.paintStatusBar : fallback,
        update: async () => undefined,
      };
    },
    onDidChangeConfiguration: () => ({ dispose() {} }),
    openTextDocument: async (options) => {
      state.details = options.content;
      return { uri: 'untitled:details' };
    },
  },
  commands: {
    registerCommand: (name, handler) => {
      state.commands[name] = handler;
      return { dispose() {} };
    },
    executeCommand: async () => undefined,
  },
};

const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'vscode') {
    return fakeVscode;
  }
  return originalLoad.call(this, request, parent, isMain);
};

const extension = require('../src/extension');

const context = {
  subscriptions: [],
  globalState: {
    get: (key) => (key === 'deepseekOffpeak.paintSnapshot' ? state.snapshot : undefined),
    update: async (key, value) => {
      if (key === 'deepseekOffpeak.paintSnapshot') {
        state.snapshot = value;
      }
    },
  },
};

const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

(async () => {
  extension.activate(context);
  await tick();

  // Barre d'etat
  assert.match(state.item.text, /DeepSeek (POINTE|CREUX)/, "texte de la barre d'etat");
  assert.ok(state.item.visible, 'indicateur visible');
  assert.ok(state.commands['deepseekOffpeak.showDetails'], 'commande de detail enregistree');
  assert.ok(state.commands['deepseekOffpeak.togglePaint'], 'commande de bascule enregistree');

  // Peinture reelle de la barre d'etat (vert ou rouge selon l'heure courante)
  const painted = state.colors['statusBar.background'];
  assert.match(painted, /^#(8B1A1A|146B3A)$/i, 'fond vert ou rouge applique');
  assert.equal(state.colors['statusBar.foreground'], '#FFFFFF');
  assert.ok(state.snapshot, 'couleurs d’origine sauvegardees');
  assert.ok(state.item.backgroundColor === undefined, 'element neutre quand la barre est peinte');

  // Detail
  await state.commands['deepseekOffpeak.showDetails']();
  assert.match(state.details, /\| 🔴 Pointe \|/);
  assert.match(state.details, /Tarifs \(USD \/ 1M tokens\)/);

  // Restauration
  await extension.deactivate();
  assert.equal(state.colors['statusBar.background'], undefined, 'fond d’origine restaure');
  assert.equal(state.snapshot, undefined, 'instantané efface');

  // Mode sans peinture : fond rouge autorise en pointe, texte vert sinon
  state.paintStatusBar = false;
  const status = require('../src/status');
  const peak = status.isPeak(new Date());
  extension.activate(context);
  await tick();
  if (peak) {
    assert.equal(state.item.backgroundColor.id, 'statusBarItem.errorBackground');
  } else {
    assert.equal(state.item.color, '#3fb950');
  }
  await extension.deactivate();

  Module._load = originalLoad;
  console.log('ok   - activation, peinture vert/rouge, detail et restauration');
  console.log(`     fond applique = ${painted}`);
  console.log(`     mode sans peinture : ${peak ? 'fond rouge (error)' : 'texte vert'}`);
})().catch((error) => {
  console.error('FAIL - test de fumee');
  console.error(error);
  process.exitCode = 1;
});
