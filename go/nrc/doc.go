// Package nrc parses, validates and formats Myanmar NRC (National
// Registration Card) numbers, and lists states, townships and citizenship
// types for form inputs.
//
// An NRC is written state/township(type)number, in Burmese
// (၁၂/ဥကတ(နိုင်)၁၂၃၄၅၆) or English (12/OuKaTa(N)123456). Parse returns the
// township and citizenship type in Burmese, the form printed on the card.
//
// The township table is generated from data/nrc/townships.json by
// scripts/nrc-codegen.mjs. Behavior matches the TypeScript (@zayatjs/core) and
// Rust (zayat) implementations: all three run the shared vectors in
// spec/nrc.json.
package nrc
