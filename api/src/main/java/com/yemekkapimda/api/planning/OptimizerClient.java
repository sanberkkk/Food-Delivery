package com.yemekkapimda.api.planning;

import com.fasterxml.jackson.databind.JsonNode;
import com.yemekkapimda.api.common.ApiException;
import com.yemekkapimda.api.planning.OptimizerDtos.MclpRequest;
import com.yemekkapimda.api.planning.OptimizerDtos.SolveRequest;
import com.yemekkapimda.api.planning.OptimizerDtos.SolveResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Python optimizer istemcisi. {@code yk.optimizer-mode=mock} iken Python'a hiç gitmez; {@link MockOptimizer}
 * aynı sözleşmede, kurallara uyan basit bir menü döndürür (plan: Kişi 1'in ilk hafta mock'u).
 */
@Component
public class OptimizerClient {
    private static final Logger log = LoggerFactory.getLogger(OptimizerClient.class);

    private final RestClient client;
    private final boolean mock;
    private final MockOptimizer mockOptimizer = new MockOptimizer();

    public OptimizerClient(RestClient optimizerClient, @Value("${yk.optimizer-mode:real}") String mode) {
        this.client = optimizerClient;
        this.mock = "mock".equalsIgnoreCase(mode == null ? "" : mode.trim());
        if (mock) {
            log.warn("Optimizer MOCK modunda: menüler Python/CP-SAT yerine MockOptimizer ile üretilecek");
        }
    }

    public boolean mock() {
        return mock;
    }

    public SolveResponse solve(SolveRequest req) {
        if (mock) {
            return mockOptimizer.solve(req);
        }
        return client.post().uri("/v1/menu/solve")
                .contentType(MediaType.APPLICATION_JSON)
                .body(req)
                .retrieve()
                .body(SolveResponse.class);
    }

    public JsonNode mclp(MclpRequest req) {
        if (mock) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "OPTIMIZER_MOCK",
                    "MCLP gerçek optimizer ister (yk.optimizer-mode=real)");
        }
        return client.post().uri("/v1/hubs/mclp")
                .contentType(MediaType.APPLICATION_JSON)
                .body(req)
                .retrieve()
                .body(JsonNode.class);
    }

    public boolean healthy() {
        if (mock) {
            return true;
        }
        try {
            JsonNode n = client.get().uri("/health").retrieve().body(JsonNode.class);
            return n != null && "UP".equals(n.path("status").asText());
        } catch (RuntimeException e) {
            return false;
        }
    }
}
