package com.yemekkapimda.api.planning;

import com.fasterxml.jackson.databind.JsonNode;
import com.yemekkapimda.api.planning.OptimizerDtos.MclpRequest;
import com.yemekkapimda.api.planning.OptimizerDtos.SolveRequest;
import com.yemekkapimda.api.planning.OptimizerDtos.SolveResponse;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class OptimizerClient {
    private final RestClient client;

    public OptimizerClient(RestClient optimizerClient) {
        this.client = optimizerClient;
    }

    public SolveResponse solve(SolveRequest req) {
        return client.post().uri("/v1/menu/solve")
                .contentType(MediaType.APPLICATION_JSON)
                .body(req)
                .retrieve()
                .body(SolveResponse.class);
    }

    public JsonNode mclp(MclpRequest req) {
        return client.post().uri("/v1/hubs/mclp")
                .contentType(MediaType.APPLICATION_JSON)
                .body(req)
                .retrieve()
                .body(JsonNode.class);
    }

    public boolean healthy() {
        try {
            JsonNode n = client.get().uri("/health").retrieve().body(JsonNode.class);
            return n != null && "UP".equals(n.path("status").asText());
        } catch (RuntimeException e) {
            return false;
        }
    }
}
