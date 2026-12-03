package com.yemekkapimda.api.user;

/**
 * Onaylanan rıza metinleri. Metin değişirse yeni sürüm eklenir, CURRENT güncellenir; eski onaylar
 * geçersiz sayılır ve kullanıcıdan yeniden onay istenir (409 CONSENT_OUTDATED).
 */
public final class ConsentTexts {
    public static final String HEALTH_DATA = "HEALTH_DATA";
    public static final String HEALTH_DATA_CURRENT = "kvkk-saglik-v1";

    public static final String HEALTH_DATA_TEXT = """
            Alerji bilgileriniz 6698 sayılı KVKK m.6 kapsamında özel nitelikli kişisel veridir (sağlık verisi).
            YemekKapımda bu bilgiyi yalnızca size alerjen içeren yemek gönderilmemesi ve alerjeni işleyen \
            mutfakların sizin için seçilmemesi amacıyla işler. Veri şifreli saklanır, menü hesaplamasına \
            kimliğiniz yerine takma adla gönderilir ve üçüncü kişilerle paylaşılmaz. Onayınızı istediğiniz \
            zaman geri çekebilirsiniz; bu durumda alerji bilginiz silinir.""";

    private ConsentTexts() {
    }

    public record Text(String kind, String version, String text) {
    }

    public static Text healthData() {
        return new Text(HEALTH_DATA, HEALTH_DATA_CURRENT, HEALTH_DATA_TEXT);
    }
}
