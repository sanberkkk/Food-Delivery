package com.yemekkapimda.api.catalog;

import com.yemekkapimda.api.auth.Access;
import com.yemekkapimda.api.user.ConsentTexts;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Herkese açık katalog (giriş gerektirmez): kayıt sırasında da gösterilir.
 * Yemeklerin alerjenleri elle girilmez; malzemelerden dish_allergen view'ı ile türetilir (V1).
 */
@RestController
@RequestMapping("/api/v1")
@Access(open = true)
public class CatalogController {

    private final CatalogRepository catalog;

    public CatalogController(CatalogRepository catalog) {
        this.catalog = catalog;
    }

    @GetMapping("/allergens")
    public List<CatalogRepository.Allergen> allergens() {
        return catalog.allergens();
    }

    @GetMapping("/ingredients")
    public List<CatalogRepository.Ingredient> ingredients() {
        return catalog.ingredients();
    }

    @GetMapping("/dishes")
    public List<CatalogRepository.Dish> dishes() {
        return catalog.dishes();
    }

    /** Kullanıcının onayladığı metin ve sürümü; tercih kaydında consentVersion olarak geri gönderilir. */
    @GetMapping("/consents/health-data")
    public ConsentTexts.Text healthDataConsent() {
        return ConsentTexts.healthData();
    }
}
