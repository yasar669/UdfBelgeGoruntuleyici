'use strict';
const vscode = require('vscode');
const { belgeSayfasi, hataSayfasi } = require('./Sayfa.js');

class UdfSaglayici {
  openCustomDocument(uri) {
    return { uri, dispose() {} };
  }

  async resolveCustomEditor(belge, panel) {
    panel.webview.options = { enableScripts: true, localResourceRoots: [] };
    const ciz = async () => {
      try {
        panel.webview.html = belgeSayfasi(await vscode.workspace.fs.readFile(belge.uri));
      } catch (hata) {
        panel.webview.html = hataSayfasi(hata instanceof Error ? hata.message : String(hata));
      }
    };
    const izleyici = vscode.workspace.createFileSystemWatcher(
      new vscode.RelativePattern(vscode.Uri.joinPath(belge.uri, '..'), '*'));
    const degisti = (uri) => { if (uri.toString() === belge.uri.toString()) void ciz(); };
    izleyici.onDidChange(degisti);
    izleyici.onDidCreate(degisti);
    panel.onDidDispose(() => izleyici.dispose());
    await ciz();
  }
}

exports.activate = (baglam) => {
  baglam.subscriptions.push(vscode.window.registerCustomEditorProvider('udfBelge.goruntuleyici', new UdfSaglayici(), {
    webviewOptions: { retainContextWhenHidden: true, enableFindWidget: true },
    supportsMultipleEditorsPerDocument: true
  }));
};
