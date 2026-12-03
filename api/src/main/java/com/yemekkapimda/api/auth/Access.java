package com.yemekkapimda.api.auth;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * /api/v1 uç noktalarının kimlerin çağırabileceği. Sınıfa ya da metoda konur; metottaki kazanır.
 * Boş liste = giriş yapmış herkes. /api/v1 altında bu ek açıklaması olmayan uç nokta reddedilir
 * (yanlışlıkla açık uç nokta bırakmamak için).
 */
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.TYPE, ElementType.METHOD})
public @interface Access {
    Role[] value() default {};

    /** true: giriş gerektirmez (kayıt, giriş). */
    boolean open() default false;
}
