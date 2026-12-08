'use strict';

/**
 * Test de fumee : charge l'extension avec un faux module `vscode`
 * pour verifier qu'elle s'active, renseigne la barre d'etat et produit le detail.
 */

const assert = require('node:assert/strict');
const Module = require('node:module');

const captured = { commands: {}, warnings: [] };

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
        name: '',
        command: undefined,
        accessibilityInformation: undefined,
        visible: false,
        show() {
          this.visible = true;
        },
        dispose() {},
      };
      captured.item = item;
      return item;
    },
    createOutputChannel: () => ({
      appendLine(line) {
        captured.log = (captured.log || '') + line + '\n';
      },
      show() {},
      dispose() {},
    }),
    showWarningMessage: async (message) => {
      captured.warnings.push(message);
      return undefined;
    },
    showInformationMessage: async () => undefined,
    showTextDocument: async () => undefined,
  },
  workspace: {
    getConfiguration: () => ({ get: (_key, fallback) => fallback }),
    onDidChangeConfiguration: () => ({ dispose() {} }),
    openTextDocument: async (options) => {
      captured.details = options.content;
      return { uri: 'untitled:details' };
    },
  },
  commands: {
    registerCommand: (name, handler) => {
      captured.commands[name] = handler;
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

(async () => {
  extension.activate({ subscriptions: [] });

  assert.match(captured.item.text, /DeepSeek (POINTE|CREUX)/, "texte de la barre d'etat");
  assert.ok(captured.item.visible, 'indicateur visible');
  assert.match(
    captured.item.backgroundColor.id,
    /^deepseekOffpeak\.(peak|offPeak)Background$/
  );
  assert.match(captured.item.tooltip.value, /Heures de \*\*pointe\*\*|Heures \*\*creuses\*\*/);
  assert.ok(captured.commands['deepseekOffpeak.showDetails'], 'commande de detail enregistree');

  await captured.commands['deepseekOffpeak.showDetails']();
  assert.match(captured.details, /\| 🔴 Pointe \|/);
  assert.match(captured.details, /Tarifs \(USD \/ 1M tokens\)/);
  assert.match(captured.details, /deepseek-flash/);

  const before = captured.item.text;
  captured.commands['deepseekOffpeak.refresh']();
  assert.equal(captured.item.text, before, 'rafraichissement idempotent');

  extension.deactivate();
  Module._load = originalLoad;
  console.log("ok   - activation, barre d'etat, detail et rafraichissement");
  console.log(`     texte = "${before}"`);
  console.log(`     fond  = ${captured.item.backgroundColor.id}`);
})().catch((error) => {
  console.error('FAIL - test de fumee');
  console.error(error);
  process.exitCode = 1;
});
