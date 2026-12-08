package repositories

import "testing"

func TestValidateVisitorID(t *testing.T) {
	valid := []string{
		"3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
		"seed-0001",
	}
	for _, id := range valid {
		if !ValidateVisitorID(id) {
			t.Errorf("%q should be valid", id)
		}
	}

	invalid := []string{
		"",
		"ab",
		"12345678901234567890123456789012345678901234567890123456789012345",
		"visitor id",
		"bad_id!",
	}
	for _, id := range invalid {
		if ValidateVisitorID(id) {
			t.Errorf("%q should be invalid", id)
		}
	}
}
