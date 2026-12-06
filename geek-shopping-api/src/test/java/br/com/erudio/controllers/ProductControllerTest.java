package br.com.erudio.controllers;

import br.com.erudio.config.WebConfig;
import br.com.erudio.exception.ResourceNotFoundException;
import br.com.erudio.services.ProductService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ProductController.class)
@Import(WebConfig.class)
class ProductControllerTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private ProductService service;

    @Test
    void invalidCreateReturnsFieldMessagesInPortuguese() throws Exception {
        mvc.perform(post("/api/product/v1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"", "description":"Mouse", "price":0}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.type").value("about:blank"))
                .andExpect(jsonPath("$.errors.name").value("O nome é obrigatório."))
                .andExpect(jsonPath("$.errors.price").value("O preço deve ser maior que zero."));
        verifyNoInteractions(service);
    }

    @Test
    void updateRejectsExtraDecimalPlaces() throws Exception {
        mvc.perform(put("/api/product/v1/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Mouse", "description":"Mouse sem fio", "price":12.345}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.price").exists());
        verifyNoInteractions(service);
    }

    @Test
    void invalidPathIdReturnsBadRequest() throws Exception {
        mvc.perform(get("/api/product/v1/0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.id").value("O ID deve ser maior que zero."));
        verifyNoInteractions(service);
    }

    @Test
    void missingProductReturnsDomainError() throws Exception {
        when(service.findById(999L)).thenThrow(new ResourceNotFoundException("Produto não encontrado."));

        mvc.perform(get("/api/product/v1/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Produto não encontrado."));
    }

    @Test
    void corsAllowsConfiguredOrigin() throws Exception {
        mvc.perform(options("/api/product/v1")
                        .header("Origin", "http://localhost:3000")
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:3000"));
    }

    @Test
    void corsRejectsUnconfiguredOrigin() throws Exception {
        mvc.perform(options("/api/product/v1")
                        .header("Origin", "http://untrusted.example")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isForbidden());
    }
}
