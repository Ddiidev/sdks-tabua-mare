package tabuamare

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestForYear(t *testing.T) {
	ctx := context.Background()
	type requestInfo struct{ path, query string }
	requests := make(chan requestInfo, 1)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests <- requestInfo{path: r.URL.Path, query: r.URL.RawQuery}
		if r.Header.Get("Authorization") != "Bearer test" {
			t.Error("expected the original client's API key")
		}
		if r.URL.Path == "/states" {
			fmt.Fprint(w, "{\"data\":[\"pb\"]}")
			return
		}
		fmt.Fprint(w, "{\"data\":[{\"id\":\"pb01\",\"year\":2025}]}")
	}))
	defer server.Close()

	client := NewClient(WithBaseURL(server.URL), WithAPIKey("test"))
	historical := client.ForYear(2025)
	const coord = "[-7.115090,-34.864000]"

	cases := []struct {
		path string
		call func(*Client) error
	}{
		{"/harbor_names/pb", func(c *Client) error {
			_, err := c.GetHarborNames(ctx, "PB")
			return err
		}},
		{"/harbors/[pb01,pe01]", func(c *Client) error {
			_, err := c.GetHarbors(ctx, "pb01", "pe01")
			return err
		}},
		{"/harbors/[pb01]", func(c *Client) error {
			harbor, err := c.GetHarbor(ctx, "pb01")
			if err == nil && harbor.Year != 2025 {
				t.Errorf("got harbor year %d, want 2025", harbor.Year)
			}
			return err
		}},
		{"/tabua-mare/pb01/1/[1,2]", func(c *Client) error {
			_, err := c.GetTideTable(ctx, "pb01", 1, []int{1, 2})
			return err
		}},
		{"/nearested-harbor/pb/" + coord, func(c *Client) error {
			_, err := c.GetNearestHarborByState(ctx, "PB", -7.11509, -34.864)
			return err
		}},
		{"/nearest-harbor-independent-state/" + coord, func(c *Client) error {
			_, err := c.GetNearestHarbor(ctx, -7.11509, -34.864)
			return err
		}},
		{"/geo-tabua-mare/" + coord + "/pb/1/[1]", func(c *Client) error {
			_, err := c.GetGeoTideTable(ctx, -7.11509, -34.864, "PB", 1, []int{1})
			return err
		}},
	}
	for _, tc := range cases {
		if err := tc.call(historical); err != nil {
			t.Fatal(err)
		}
		request := <-requests
		if request.path != tc.path || request.query != "year=2025" {
			t.Errorf("got %s?%s, want %s?year=2025", request.path, request.query, tc.path)
		}
		if err := tc.call(client); err != nil {
			t.Fatal(err)
		}
		if request := <-requests; request.query != "" {
			t.Errorf("original client sent %q, want no query", request.query)
		}
	}

	if _, err := historical.GetTideTableForMonth(ctx, "pb01", 1); err != nil {
		t.Fatal(err)
	}
	if request := <-requests; request.query != "year=2025" {
		t.Errorf("month query = %q, want year=2025", request.query)
	}
	if _, err := historical.GetStates(ctx); err != nil {
		t.Fatal(err)
	}
	if request := <-requests; request.query != "" {
		t.Errorf("states query = %q, want no query", request.query)
	}
	if _, err := historical.GetUsage(ctx); err != nil {
		t.Fatal(err)
	}
	if request := <-requests; request.query != "" {
		t.Errorf("usage query = %q, want no query", request.query)
	}

	_, err := client.ForYear(2023).GetHarbor(ctx, "pb01")
	var validationErr *ValidationError
	if !errors.As(err, &validationErr) || validationErr.Field != "year" {
		t.Fatalf("expected year validation error, got %v", err)
	}
}
