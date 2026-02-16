"""Backend API Tests for AI Flight & Hotel Finder

Tests all API endpoints:
- Health check
- Airport search
- Flight search (AI-powered, may take 10-15 seconds)
- Hotel search (AI-powered, may take 10-15 seconds)
- Search history CRUD
"""

import pytest
import requests
import time
import os

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', '').rstrip('/')

class TestHealthCheck:
    """Test API health check"""

    def test_api_root(self, api_client):
        """GET /api/ should return API message"""
        response = api_client.get(f"{BASE_URL}/api/")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "message" in data, "Response should contain 'message' field"
        assert "Flight" in data["message"], "Message should mention 'Flight'"
        print(f"✓ API health check passed: {data}")


class TestAirportSearch:
    """Test airport search endpoint"""

    def test_search_airports_by_new(self, api_client):
        """GET /api/airports/search?q=new should return airports matching 'new'"""
        response = api_client.get(f"{BASE_URL}/api/airports/search?q=new")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) > 0, "Should return at least one airport matching 'new'"
        
        # Verify at least one result contains 'new' in city, name, or code
        found_match = False
        for airport in data:
            if ('new' in airport.get('city', '').lower() or 
                'new' in airport.get('name', '').lower() or
                'new' in airport.get('code', '').lower() or
                'new' in airport.get('country', '').lower()):
                found_match = True
                break
        
        assert found_match, "At least one result should contain 'new'"
        print(f"✓ Airport search for 'new' passed: {len(data)} results")

    def test_search_airports_by_lon(self, api_client):
        """GET /api/airports/search?q=lon should return London airports"""
        response = api_client.get(f"{BASE_URL}/api/airports/search?q=lon")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) > 0, "Should return at least one airport matching 'lon'"
        
        # Check if London airports (LHR or LGW) are in results
        airport_codes = [a.get('code') for a in data]
        assert 'LHR' in airport_codes or 'LGW' in airport_codes, "Should include London airports (LHR or LGW)"
        print(f"✓ Airport search for 'lon' passed: {len(data)} results, includes London airports")

    def test_search_airports_structure(self, api_client):
        """Verify airport object structure"""
        response = api_client.get(f"{BASE_URL}/api/airports/search?q=jfk")
        assert response.status_code == 200
        
        data = response.json()
        assert len(data) > 0, "Should return at least one result"
        
        airport = data[0]
        assert 'code' in airport, "Airport should have 'code' field"
        assert 'name' in airport, "Airport should have 'name' field"
        assert 'city' in airport, "Airport should have 'city' field"
        assert 'country' in airport, "Airport should have 'country' field"
        assert isinstance(airport['code'], str), "Airport code should be string"
        assert len(airport['code']) == 3, "Airport code should be 3 letters"
        print(f"✓ Airport structure validation passed: {airport}")


class TestFlightSearch:
    """Test AI-powered flight search endpoint"""

    def test_flight_search_basic(self, api_client):
        """POST /api/flights/search with valid airports should return flights"""
        print("\n⏳ Starting flight search (may take 10-15 seconds for AI processing)...")
        
        payload = {
            "from_airport": "JFK",
            "to_airport": "LAX",
            "departure_date": "2026-03-15",
            "passengers": 1,
            "cabin_class": "economy",
            "include_hotels": False
        }
        
        start_time = time.time()
        response = api_client.post(f"{BASE_URL}/api/flights/search", json=payload)
        elapsed = time.time() - start_time
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "flights" in data, "Response should contain 'flights' field"
        assert isinstance(data["flights"], list), "Flights should be a list"
        
        print(f"✓ Flight search completed in {elapsed:.1f}s")
        print(f"  Found {len(data['flights'])} flights")
        
        # If flights returned, verify structure
        if len(data["flights"]) > 0:
            flight = data["flights"][0]
            required_fields = ['airline', 'flight_number', 'departure_time', 'arrival_time', 
                             'duration', 'price', 'currency', 'booking_url']
            for field in required_fields:
                assert field in flight, f"Flight should have '{field}' field"
            
            assert isinstance(flight['price'], (int, float)), "Price should be numeric"
            assert flight['price'] > 0, "Price should be positive"
            print(f"  Cheapest flight: {flight['airline']} - ${flight['price']}")

    def test_flight_search_creates_history(self, api_client):
        """Flight search should create search history record"""
        print("\n⏳ Testing flight search creates history...")
        
        # Clear history first
        api_client.delete(f"{BASE_URL}/api/searches")
        
        # Do a search
        payload = {
            "from_airport": "SFO",
            "to_airport": "SEA",
            "departure_date": "2026-04-01",
            "passengers": 2,
            "cabin_class": "economy",
            "include_hotels": False
        }
        
        search_response = api_client.post(f"{BASE_URL}/api/flights/search", json=payload)
        assert search_response.status_code == 200
        
        # Wait a moment for DB write
        time.sleep(0.5)
        
        # Verify history was created
        history_response = api_client.get(f"{BASE_URL}/api/searches")
        assert history_response.status_code == 200
        
        history = history_response.json()
        assert isinstance(history, list), "History should be a list"
        assert len(history) >= 1, "History should contain at least the search we just made"
        
        # Find our search in history
        found = False
        for search in history:
            if search.get('from_airport') == 'SFO' and search.get('to_airport') == 'SEA':
                found = True
                assert search['passengers'] == 2, "Search history should match passengers"
                assert 'created_at' in search, "Search should have created_at timestamp"
                break
        
        assert found, "Should find our search in history"
        print(f"✓ Flight search created history record successfully")


class TestHotelSearch:
    """Test AI-powered hotel search endpoint"""

    def test_hotel_search_basic(self, api_client):
        """POST /api/hotels/search with valid city should return hotels"""
        print("\n⏳ Starting hotel search (may take 10-15 seconds for AI processing)...")
        
        payload = {
            "city": "Los Angeles",
            "check_in": "2026-03-15",
            "check_out": "2026-03-17",
            "guests": 2
        }
        
        start_time = time.time()
        response = api_client.post(f"{BASE_URL}/api/hotels/search", json=payload)
        elapsed = time.time() - start_time
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "hotels" in data, "Response should contain 'hotels' field"
        assert isinstance(data["hotels"], list), "Hotels should be a list"
        
        print(f"✓ Hotel search completed in {elapsed:.1f}s")
        print(f"  Found {len(data['hotels'])} hotels")
        
        # If hotels returned, verify structure
        if len(data["hotels"]) > 0:
            hotel = data["hotels"][0]
            required_fields = ['name', 'rating', 'stars', 'price_per_night', 'total_price', 
                             'currency', 'address', 'amenities', 'booking_url']
            for field in required_fields:
                assert field in hotel, f"Hotel should have '{field}' field"
            
            assert isinstance(hotel['price_per_night'], (int, float)), "Price should be numeric"
            assert hotel['price_per_night'] > 0, "Price should be positive"
            assert isinstance(hotel['amenities'], list), "Amenities should be a list"
            print(f"  Cheapest hotel: {hotel['name']} - ${hotel['price_per_night']}/night")


class TestSearchHistory:
    """Test search history endpoints"""

    def test_get_search_history(self, api_client):
        """GET /api/searches should return search history"""
        response = api_client.get(f"{BASE_URL}/api/searches")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Search history should be a list"
        print(f"✓ Get search history passed: {len(data)} searches")

    def test_clear_search_history(self, api_client):
        """DELETE /api/searches should clear history"""
        # First, make sure there's some history
        get_response = api_client.get(f"{BASE_URL}/api/searches")
        initial_count = len(get_response.json())
        print(f"  Initial history count: {initial_count}")
        
        # Clear history
        delete_response = api_client.delete(f"{BASE_URL}/api/searches")
        assert delete_response.status_code == 200, f"Expected 200, got {delete_response.status_code}"
        
        data = delete_response.json()
        assert "message" in data, "Response should contain message"
        
        # Verify history is empty
        verify_response = api_client.get(f"{BASE_URL}/api/searches")
        assert verify_response.status_code == 200
        
        history = verify_response.json()
        assert len(history) == 0, "History should be empty after delete"
        print(f"✓ Clear search history passed: deleted {initial_count} records")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
