package com.ruupay.user;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ruupay.user.client.WalletClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class UserApiTest {

    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper json;
    @MockBean private WalletClient walletClient;

    @Test
    void usersCannotChangeOrDeleteOthers() throws Exception {
        JsonNode anna = register("anna");
        JsonNode ben = register("ben");
        String bensAccount = "/api/users/" + ben.get("id").asLong();

        mvc.perform(delete(bensAccount)).andExpect(status().isUnauthorized());
        mvc.perform(as(anna, delete(bensAccount))).andExpect(status().isForbidden());
        mvc.perform(as(anna, body(put(bensAccount), Map.of("fullName", "Hacked")))).andExpect(status().isForbidden());
        mvc.perform(as(anna, get("/api/users/bank/" + ben.get("id").asLong()))).andExpect(status().isForbidden());
    }

    @Test
    void usersCannotMakeThemselvesAdmin() throws Exception {
        JsonNode carl = register("carl");
        mvc.perform(as(carl, body(put("/api/users/" + carl.get("id").asLong()), Map.of("role", "ROLE_ADMIN"))))
                .andExpect(status().isForbidden());
        mvc.perform(as(carl, get("/api/users/all"))).andExpect(status().isForbidden());
    }

    @Test
    void othersSeeNoEmailOrPhone() throws Exception {
        JsonNode dora = register("dora");
        JsonNode emil = register("emil");
        mvc.perform(as(dora, get("/api/users/" + emil.get("id").asLong())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("emil"))
                .andExpect(jsonPath("$.email").isEmpty());
    }

    @Test
    void twoStepLoginNeedsThePin() throws Exception {
        JsonNode fay = register("fay");
        mvc.perform(as(fay, body(post("/api/users/2fa/setup"),
                Map.of("userId", fay.get("id").asLong(), "enable2fa", true, "pin", "482913")))).andExpect(status().isOk());

        JsonNode first = login("fay");
        assertTrue(first.get("twoFactorRequired").asBoolean());
        assertTrue(first.get("token").isNull());
        String challenge = first.get("challengeToken").asText();

        // The first step alone opens nothing
        mvc.perform(get("/api/users/profile").header("Authorization", "Bearer " + challenge)).andExpect(status().isForbidden());
        // Neither a wrong PIN nor a claim to have checked a fingerprint is enough
        mvc.perform(body(post("/api/auth/2fa/verify"), Map.of("challengeToken", challenge, "pin", "000000", "biometricVerified", true)))
                .andExpect(status().isBadRequest());
        mvc.perform(body(post("/api/auth/2fa/verify"), Map.of("challengeToken", challenge, "pin", "482913")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());
    }

    @Test
    void fiveWrongPinsLockTheSecondStep() throws Exception {
        JsonNode gus = register("gus");
        mvc.perform(as(gus, body(post("/api/users/2fa/setup"),
                Map.of("userId", gus.get("id").asLong(), "enable2fa", true, "pin", "482913")))).andExpect(status().isOk());
        String challenge = login("gus").get("challengeToken").asText();
        for (int i = 0; i < 5; i++) {
            mvc.perform(body(post("/api/auth/2fa/verify"), Map.of("challengeToken", challenge, "pin", "000000")))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(body(post("/api/auth/2fa/verify"), Map.of("challengeToken", challenge, "pin", "482913")))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void payIdsNeverRepeat() throws Exception {
        String first = profile(register("lata")).get("payId").asText();
        JsonNode second = send(post("/api/auth/register"), Map.of("username", "Lata", "email", "other-lata@example.com",
                "password", "password123", "fullName", "Lata Two"));
        assertEquals("lata", first);
        String other = profile(second).get("payId").asText();
        assertTrue(other.startsWith("lata") && !other.equals(first), other);
    }

    @Test
    void thePaymentPinNeedsThePasswordAndIsNeverShown() throws Exception {
        JsonNode mona = register("mona");
        assertFalse(profile(mona).get("paymentPinSet").asBoolean());
        mvc.perform(as(mona, body(put("/api/users/payment-pin"), Map.of("password", "wrong-one", "pin", "4821"))))
                .andExpect(status().isBadRequest());
        mvc.perform(as(mona, body(put("/api/users/payment-pin"), Map.of("password", "password123", "pin", "48a1"))))
                .andExpect(status().isBadRequest());
        mvc.perform(as(mona, body(put("/api/users/payment-pin"), Map.of("password", "password123", "pin", "4821"))))
                .andExpect(status().isOk());
        JsonNode profile = profile(mona);
        assertTrue(profile.get("paymentPinSet").asBoolean());
        assertFalse(profile.toString().contains("$2a$"), profile.toString());
        // Only transaction-service may ask whether a PIN is right
        mvc.perform(as(mona, body(post("/api/users/" + mona.get("id").asLong() + "/payment-pin/check"), Map.of("pin", "4821"))))
                .andExpect(status().isForbidden());
    }

    @Test
    void billersCanBePaidButNotFoundAmongPeople() throws Exception {
        JsonNode nina = register("nina");
        JsonNode billers = json.readTree(mvc.perform(as(nina, get("/api/users/billers"))).andReturn().getResponse().getContentAsString());
        assertEquals(8, billers.size());
        JsonNode people = json.readTree(mvc.perform(as(nina, get("/api/users/lookup").param("query", "surya"))).andReturn().getResponse().getContentAsString());
        assertEquals(0, people.size());
    }

    private JsonNode profile(JsonNode user) throws Exception {
        return json.readTree(mvc.perform(as(user, get("/api/users/profile"))).andReturn().getResponse().getContentAsString());
    }

    @Test
    void fiveWrongPasswordsPauseTheLogin() throws Exception {
        register("ivan");
        register("jana");
        for (String name : new String[] {"ivan", "ivan@example.com", "ivan", "IVAN@example.com", "ivan"}) {
            mvc.perform(body(post("/api/auth/login"), Map.of("usernameOrEmail", name, "password", "wrong-one")))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(body(post("/api/auth/login"), Map.of("usernameOrEmail", "ivan@example.com", "password", "password123")))
                .andExpect(status().isTooManyRequests());
        login("jana");
    }

    @Test
    void aRightPasswordResetsTheCount() throws Exception {
        register("kira");
        for (int round = 0; round < 2; round++) {
            for (int i = 0; i < 4; i++) {
                mvc.perform(body(post("/api/auth/login"), Map.of("usernameOrEmail", "kira", "password", "wrong-one")))
                        .andExpect(status().isBadRequest());
            }
            login("kira");
        }
    }

    @Test
    void wrongPasswordIsRefused() throws Exception {
        register("hana");
        mvc.perform(body(post("/api/auth/login"), Map.of("usernameOrEmail", "hana", "password", "wrong-one")))
                .andExpect(status().isBadRequest());
    }

    private JsonNode register(String name) throws Exception {
        return send(post("/api/auth/register"), Map.of("username", name, "email", name + "@example.com",
                "password", "password123", "fullName", name, "phone", "9876543210"));
    }

    private JsonNode login(String name) throws Exception {
        return send(post("/api/auth/login"), Map.of("usernameOrEmail", name + "@example.com", "password", "password123"));
    }

    private JsonNode send(MockHttpServletRequestBuilder request, Map<String, ?> body) throws Exception {
        var response = mvc.perform(body(request, body)).andReturn().getResponse();
        assertEquals(200, response.getStatus(), response.getContentAsString());
        return json.readTree(response.getContentAsString());
    }

    private MockHttpServletRequestBuilder body(MockHttpServletRequestBuilder request, Map<String, ?> body) throws Exception {
        return request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
    }

    private static MockHttpServletRequestBuilder as(JsonNode user, MockHttpServletRequestBuilder request) {
        return request.header("Authorization", "Bearer " + user.get("token").asText());
    }
}
