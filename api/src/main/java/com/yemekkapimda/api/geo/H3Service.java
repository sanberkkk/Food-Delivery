package com.yemekkapimda.api.geo;

import com.uber.h3core.H3Core;
import com.uber.h3core.util.LatLng;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;

/** Uber H3 sarmalayıcı. Çözünürlükler: 7 şehir ısı haritası, 8 hub hizmet alanı, 9 ham konum. */
@Component
public class H3Service {
    public static final int RES_CITY = 7;
    public static final int RES_HUB = 8;
    public static final int RES_RAW = 9;

    private final H3Core h3;

    public H3Service() {
        try {
            this.h3 = H3Core.newInstance();
        } catch (IOException e) {
            throw new UncheckedIOException("H3 yerel kütüphanesi yüklenemedi", e);
        }
    }

    public record Cells(String r7, String r8, String r9) {
    }

    /** Ham veri en ince çözünürlükte tutulur; üst seviyeler atadan türetilir. */
    public Cells cells(double lat, double lng) {
        String r9 = h3.latLngToCellAddress(lat, lng, RES_RAW);
        return new Cells(h3.cellToParentAddress(r9, RES_CITY), h3.cellToParentAddress(r9, RES_HUB), r9);
    }

    public List<String> disk(String cell, int k) {
        return h3.gridDisk(cell, k);
    }

    /** Grid mesafesi; tanımsızsa (çok uzak / beşgen) Long.MAX_VALUE. */
    public long distance(String a, String b) {
        try {
            return h3.gridDistance(a, b);
        } catch (RuntimeException e) {
            return Long.MAX_VALUE;
        }
    }

    public double[] center(String cell) {
        LatLng ll = h3.cellToLatLng(cell);
        return new double[]{ll.lat, ll.lng};
    }
}
