'use strict';
const vscode = require('vscode');
const { belgeSayfasi, hataSayfasi } = require('./Sayfa.js');
const { klasorlereAyir } = require('./BelgeListesi.js');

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

// Sol şeritteki panel: çalışma klasöründeki UDF belgeleri, klasörlerine göre.
class BelgeListesi {
  #degisti = new vscode.EventEmitter();
  onDidChangeTreeData = this.#degisti.event;

  yenile() {
    this.#degisti.fire();
  }

  async getChildren(klasor) {
    if (klasor) return klasor.belgeler;
    const uriler = await vscode.workspace.findFiles('**/*.{udf,UDF}');
    const klasorler = klasorlereAyir(uriler.map((uri) => ({ uri, yol: vscode.workspace.asRelativePath(uri) })));
    return klasorler.length === 1 ? klasorler[0].belgeler : klasorler;
  }

  getTreeItem(oge) {
    if (oge.belgeler) {
      const satir = new vscode.TreeItem(oge.ad === '.' ? 'Ana klasör' : oge.ad, vscode.TreeItemCollapsibleState.Expanded);
      satir.id = oge.yol;
      satir.description = oge.ustKlasor;
      satir.tooltip = `${oge.yol} (${oge.belgeler.length} belge)`;
      return satir;
    }
    const satir = new vscode.TreeItem(oge.uri);
    satir.iconPath = vscode.ThemeIcon.File;
    satir.tooltip = oge.yol;
    satir.command = { command: 'vscode.open', title: 'Belgeyi aç', arguments: [oge.uri] };
    return satir;
  }
}

function listeyiKur() {
  const liste = new BelgeListesi();
  const panel = vscode.window.createTreeView('udfBelge.liste', { treeDataProvider: liste });
  const izleyici = vscode.workspace.createFileSystemWatcher('**/*.{udf,UDF}', false, true, false);
  const yenile = () => liste.yenile();
  return [
    panel, izleyici,
    izleyici.onDidCreate(yenile), izleyici.onDidDelete(yenile),
    vscode.workspace.onDidChangeWorkspaceFolders(yenile),
    // Klasör bütünüyle silinince veya taşınınca tek tek dosya bildirimi gelmeyebilir.
    panel.onDidChangeVisibility((e) => { if (e.visible) yenile(); })
  ];
}

exports.activate = (baglam) => {
  baglam.subscriptions.push(...listeyiKur());
  baglam.subscriptions.push(vscode.window.registerCustomEditorProvider('udfBelge.goruntuleyici', new UdfSaglayici(), {
    webviewOptions: { retainContextWhenHidden: true, enableFindWidget: true },
    supportsMultipleEditorsPerDocument: true
  }));
};
