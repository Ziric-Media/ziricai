#!/usr/bin/env node
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const companyId = "rostec-college";
const { getCompany } = await import("../services/tenants/companyService.js");
const { runCompanySarahCollegeTurn, shouldRunCollegeReceptionChat } = await import("../services/sarah/company/companyReceptionCollegeChat.js");

const company = await getCompany(companyId);
console.log("collegeRoute", await shouldRunCollegeReceptionChat(companyId));

const turn = await runCompanySarahCollegeTurn({
    companyId,
    companyName: company?.name || "Rosetec Technical FET College",
    consumerDisplayName: "Test",
    text: "Which subjects do you offer and how much?",
    history: [],
});

console.log("--- reply ---");
console.log(turn.reply);