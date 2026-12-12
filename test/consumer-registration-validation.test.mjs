import test from "node:test";
import assert from "node:assert/strict";
import {
    validateRegistrationLocation,
    validatePersonNames,
    consumerRegistrationStrictComplete,
} from "../services/users/consumerRegistrationValidation.js";

test("validatePersonNames rejects short and numeric names", () => {
    assert.equal(validatePersonNames("J", "Doe").ok, false);
    assert.equal(validatePersonNames("John", "Doe5").ok, false);
    assert.equal(validatePersonNames("John", "Doe").ok, true);
});

test("validateRegistrationLocation enforces South Africa province and city", () => {
    const bad = validateRegistrationLocation({ countryCode: "ZA", regionCode: "", city: "Johannesburg" });
    assert.equal(bad.ok, false);
    const good = validateRegistrationLocation({
        countryCode: "ZA",
        regionCode: "GP",
        city: "Johannesburg",
    });
    assert.equal(good.ok, true);
    assert.equal(good.country, "South Africa");
});

test("consumerRegistrationStrictComplete requires phone and geo", () => {
    assert.equal(
        consumerRegistrationStrictComplete({
            firstName: "John",
            lastName: "Doe",
            phone: "+27123456789",
            countryCode: "ZA",
            country: "South Africa",
            regionCode: "GP",
            region: "Gauteng",
            city: "Johannesburg",
        }),
        true
    );
    assert.equal(
        consumerRegistrationStrictComplete({
            firstName: "John",
            lastName: "Doe",
            phone: "+27123456789",
            countryCode: "ZA",
            country: "South Africa",
            city: "Johannesburg",
        }),
        false
    );
});