# UDF Belge Görüntüleyici

UYAP'tan indirilen `.udf` belgelerini VS Code içinde, sayfa düzeniyle açar. Dosya listesinde de bu belgeleri ayrı bir UDF simgesiyle gösterir.

Bu eklenti bağımsız bir çalışmadır. Adalet Bakanlığı veya UYAP ile bir bağlantısı yoktur, resmî bir UYAP ürünü değildir. Resmî işlemlerde belgenin aslını ve [UYAP Editör](https://uyap.gov.tr/UYAP-Editor) programını esas alın.

## Neler yapar?

- Belgeyi kâğıt boyutu, kenar boşlukları, yazı tipi, hizalama, girinti ve sekme duraklarıyla birlikte gösterir.
- İcra emri, takip talebi, haciz talebi gibi form belgelerinde alanları belgenin veri bölümünden doldurur.
- Tabloları, belgeye gömülü resimleri, üst ve alt bilgiyi, sayfa numarasını gösterir.
- Belgede e-imza dosyası bulunup bulunmadığını ve varsa UYAP doğrulama kodunu yazar.
- Yakınlaştırma, genişliğe sığdırma ve belge içinde arama sağlar.
- Sol şeritteki **UDF Belgeleri** panelinde, açık klasördeki bütün UDF belgelerini klasörlerine göre listeler.

## Kullanım

Dosya listesinden bir `.udf` belgesine tıklamanız yeterlidir. Belge, pencerenin genişliğine sığdırılmış olarak açılır.

**UDF Belgeleri** panelini klavyeden açmak için Mac'te `Cmd+Option+U`, Windows ve Linux'ta `Ctrl+Alt+U` tuşlarına basın. Ok tuşlarıyla belgeler arasında gezinip `Enter` ile açabilirsiniz. Kısayolu VS Code'un klavye kısayolları ekranından değiştirebilirsiniz.

Yakınlaştırmak veya uzaklaştırmak için:

- Dokunmatik yüzeyde iki parmağınızı açıp kapatın.
- Farede `Cmd` veya `Ctrl` tuşunu basılı tutup tekerleği çevirin.
- `Cmd` veya `Ctrl` ile `+`, `-` ve `0` tuşlarını kullanın.

Yeniden sığdırmak için üstteki **Genişliğe sığdır** düğmesine basın.

## Gizlilik

Belgeler yalnızca bilgisayarınızda işlenir. Eklenti internete bağlanmaz, veri toplamaz ve belgeleri değiştirmez. Dış kütüphane kullanmaz; çalışan kodun tamamı bu depodadır.

## Sınırları

- Yalnızca görüntüler. Belge düzenlemez, imzalamaz, yazdırmaz.
- E-imzanın geçerliliğini denetlemez.
- Satır ve sayfa sonları UYAP Editör'dekinden biraz farklı olabilir.
- Otomatik madde numaraları ve işaretleri temel düzeyde desteklenir.

## Geliştirme

Testler için Node.js yeterlidir, kurulacak paket yoktur:

```
npm test
```

Testlerdeki belgeler uydurmadır. Hata bildirirken gerçek dava veya icra belgelerinizi paylaşmayın; içlerinde kimlik numarası ve adres gibi kişisel bilgiler bulunur.

## Lisans

MIT
