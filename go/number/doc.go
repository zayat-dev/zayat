// Package number converts between Arabic and Myanmar digits, spells numbers
// in Burmese words and parses Burmese amounts such as "၅သိန်း".
//
// Behavior matches the TypeScript (@zayatjs/core) and Rust (zayat)
// implementations: all three run the shared vectors in spec/number.json.
//
// Burmese text is Unicode (not Zawgyi), with combining marks in canonical
// order (dot below U+1037 before asat U+103A).
package number
