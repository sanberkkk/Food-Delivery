package com.yemekkapimda.api.catalog;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

@Repository
public class CatalogRepository {

    public record Allergen(String id, String name) {
    }

    public record Ingredient(String id, String name, List<String> allergens) {
    }

    /** Alerjenler malzemelerden türetilir (dish_allergen görünümü). */
    public record Dish(String id, String name, String description, String region,
                       List<String> ingredientIds, Set<String> allergens) {
    }

    private final JdbcClient jdbc;

    public CatalogRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<Allergen> allergens() {
        return jdbc.sql("select id, name from allergen order by name")
                .query((rs, i) -> new Allergen(rs.getString("id"), rs.getString("name"))).list();
    }

    public List<Ingredient> ingredients() {
        Map<String, Ingredient> out = new LinkedHashMap<>();
        jdbc.sql("""
                        select i.id, i.name, ia.allergen_id
                        from ingredient i left join ingredient_allergen ia on ia.ingredient_id = i.id
                        order by i.name""")
                .query(rs -> {
                    Ingredient ing = out.computeIfAbsent(rs.getString("id"),
                            k -> new Ingredient(k, getName(rs), new ArrayList<>()));
                    String a = rs.getString("allergen_id");
                    if (a != null) {
                        ing.allergens().add(a);
                    }
                });
        return new ArrayList<>(out.values());
    }

    public List<Dish> dishes() {
        Map<String, List<String>> ingredients = new LinkedHashMap<>();
        jdbc.sql("select dish_id, ingredient_id from dish_ingredient order by dish_id, ingredient_id")
                .query(rs -> {
                    ingredients.computeIfAbsent(rs.getString("dish_id"), k -> new ArrayList<>())
                            .add(rs.getString("ingredient_id"));
                });
        Map<String, Set<String>> allergens = new LinkedHashMap<>();
        jdbc.sql("select dish_id, allergen_id from dish_allergen")
                .query(rs -> {
                    allergens.computeIfAbsent(rs.getString("dish_id"), k -> new TreeSet<>())
                            .add(rs.getString("allergen_id"));
                });
        return jdbc.sql("select id, name, description, region from dish where active order by name")
                .query((rs, i) -> {
                    String id = rs.getString("id");
                    return new Dish(id, rs.getString("name"), rs.getString("description"), rs.getString("region"),
                            ingredients.getOrDefault(id, List.of()), allergens.getOrDefault(id, Set.of()));
                }).list();
    }

    private static String getName(java.sql.ResultSet rs) {
        try {
            return rs.getString("name");
        } catch (java.sql.SQLException e) {
            throw new IllegalStateException(e);
        }
    }
}
