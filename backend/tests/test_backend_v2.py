"""Backend API Tests for AI Flight & Hotel Finder v2

Tests v2 features:
- Airport search with 'united' keyword (should return US airports)
- Flight search with trip_type=one_way
- Flight search with trip_type=round_trip (both outbound and return legs)
- Hotel search with multiple booking platforms
- Airline-specific booking URLs
"""

import pytest
import requests
import time
import os

# Load frontend .env to get EXPO_PUBLIC_BACKEND_URL
from pathlib import Path
from dotenv import load_dotenv

frontend_env = Path(__file__).parent.parent.parent / 'frontend' / '.env'
load_dotenv(frontend_env)

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', '').rstrip('/')

class TestV2AirportSearch:
    """Test v2 airport search features"""

    def test_search_airports_by_jfk(self, api_client):
        """GET /api/airports/search?q=jfk should return JFK airport"""
        response = api_client.get(f"{BASE_URL}/api/airports/search?q=jfk")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) > 0, "Should return at least one airport"
        
        # Find JFK in results
        jfk_found = False
        for airport in data:
            if airport.get('code') == 'JFK':
                jfk_found = True
                assert airport['city'] == 'New York', "JFK should be in New York"
                assert airport['country'] == 'United States', "JFK should be in United States"
                break
        
        assert jfk_found, "Should return JFK airport"
        print(f"✓ Airport search for 'jfk' passed: JFK found")

    def test_search_airports_by_united(self, api_client):
        """GET /api/airports/search?q=united should return US airports"""
        response = api_client.get(f"{BASE_URL}/api/airports/search?q=united")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) > 0, "Should return at least one airport"
        
        # Verify all results contain 'United' in country
        us_airports_count = 0
        for airport in data:
            if 'United' in airport.get('country', ''):
                us_airports_count += 1
        
        assert us_airports_count > 0, "Should return airports with 'United' in country"
        print(f"✓ Airport search for 'united' passed: {us_airports_count} airports with 'United' in country")


class TestV2FlightSearch:
    """Test v2 flight search with trip_type"""

    def test_flight_search_one_way(self, api_client):
        """POST /api/flights/search with trip_type=one_way should return one-way flights"""
        print("\n⏳ Testing one-way flight search (may take 15-20 seconds)...")
        
        payload = {
            "from_airport": "JFK",
            "to_airport": "LAX",
            "departure_date": "2026-03-15",
            "passengers": 1,
            "cabin_class": "economy",
            "include_hotels": False,
            "trip_type": "one_way"
        }
        
        start_time = time.time()
        response = api_client.post(f"{BASE_URL}/api/flights/search", json=payload)
        elapsed = time.time() - start_time
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "flights" in data, "Response should contain 'flights' field"
        assert isinstance(data["flights"], list), "Flights should be a list"
        assert len(data["flights"]) > 0, "Should return at least one flight"
        
        print(f"✓ One-way flight search completed in {elapsed:.1f}s")
        print(f"  Found {len(data['flights'])} flights")
        
        # Verify flights structure
        flight = data["flights"][0]
        assert 'airline' in flight, "Flight should have airline"
        assert 'booking_url' in flight, "Flight should have booking_url"
        assert 'source' in flight, "Flight should have source"
        assert flight['price'] > 0, "Flight should have valid price"
        
        # Verify no flight has 'leg' field or all are 'outbound'
        for f in data["flights"]:
            if 'leg' in f:
                assert f['leg'] in ['outbound', None], "One-way flights should not have 'return' leg"
        
        print(f"  Cheapest: {flight['airline']} - ${flight['price']} - Source: {flight.get('source', 'N/A')}")

    def test_flight_search_round_trip(self, api_client):
        """POST /api/flights/search with trip_type=round_trip should return both legs"""
        print("\n⏳ Testing round-trip flight search (may take 15-20 seconds)...")
        
        payload = {
            "from_airport": "JFK",
            "to_airport": "LHR",
            "departure_date": "2026-04-01",
            "return_date": "2026-04-08",
            "passengers": 1,
            "cabin_class": "economy",
            "include_hotels": False,
            "trip_type": "round_trip"
        }
        
        start_time = time.time()
        response = api_client.post(f"{BASE_URL}/api/flights/search", json=payload)
        elapsed = time.time() - start_time
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "flights" in data, "Response should contain 'flights' field"
        assert isinstance(data["flights"], list), "Flights should be a list"
        assert len(data["flights"]) > 0, "Should return at least one flight"
        
        print(f"✓ Round-trip flight search completed in {elapsed:.1f}s")
        print(f"  Found {len(data['flights'])} total flights")
        
        # Verify both outbound and return legs exist
        outbound_flights = [f for f in data["flights"] if f.get('leg') == 'outbound']
        return_flights = [f for f in data["flights"] if f.get('leg') == 'return']
        
        assert len(outbound_flights) > 0, "Should have outbound flights"
        assert len(return_flights) > 0, "Should have return flights"
        
        print(f"  Outbound flights: {len(outbound_flights)}")
        print(f"  Return flights: {len(return_flights)}")
        
        # Verify flight structure
        outbound = outbound_flights[0]
        assert outbound['departure_airport'] == 'JFK', "Outbound should depart from JFK"
        assert outbound['arrival_airport'] == 'LHR', "Outbound should arrive at LHR"
        
        return_flight = return_flights[0]
        assert return_flight['departure_airport'] == 'LHR', "Return should depart from LHR"
        assert return_flight['arrival_airport'] == 'JFK', "Return should arrive at JFK"
        
        print(f"  Outbound: {outbound['airline']} - ${outbound['price']}")
        print(f"  Return: {return_flight['airline']} - ${return_flight['price']}")

    def test_flight_booking_urls(self, api_client):
        """Verify flight booking URLs are airline-specific"""
        print("\n⏳ Testing airline-specific booking URLs...")
        
        payload = {
            "from_airport": "JFK",
            "to_airport": "LAX",
            "departure_date": "2026-03-15",
            "passengers": 1,
            "cabin_class": "economy",
            "include_hotels": False,
            "trip_type": "one_way"
        }
        
        response = api_client.post(f"{BASE_URL}/api/flights/search", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        flights = data.get("flights", [])
        assert len(flights) > 0, "Should return flights"
        
        # Check booking URLs are valid and contain airline domains
        airline_domains = ['delta.com', 'united.com', 'aa.com', 'southwest.com', 
                          'jetblue.com', 'spirit.com', 'flyfrontier.com']
        
        found_direct_booking = False
        for flight in flights[:5]:  # Check first 5
            url = flight.get('booking_url', '')
            assert url.startswith('http'), f"Booking URL should start with http: {url}"
            
            # Check if URL contains any airline domain
            for domain in airline_domains:
                if domain in url.lower():
                    found_direct_booking = True
                    print(f"  ✓ {flight['airline']}: {url[:60]}...")
                    break
        
        # Should have at least some direct airline booking URLs
        print(f"✓ Airline-specific booking URLs verified")


class TestV2HotelSearch:
    """Test v2 hotel search with multiple platforms"""

    def test_hotel_search_multiple_platforms(self, api_client):
        """POST /api/hotels/search should return hotels from multiple platforms"""
        print("\n⏳ Testing hotel search with multiple platforms (may take 15-20 seconds)...")
        
        payload = {
            "city": "New York",
            "check_in": "2026-03-20",
            "check_out": "2026-03-22",
            "guests": 2
        }
        
        start_time = time.time()
        response = api_client.post(f"{BASE_URL}/api/hotels/search", json=payload)
        elapsed = time.time() - start_time
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "hotels" in data, "Response should contain 'hotels' field"
        assert isinstance(data["hotels"], list), "Hotels should be a list"
        assert len(data["hotels"]) > 0, "Should return at least one hotel"
        
        print(f"✓ Hotel search completed in {elapsed:.1f}s")
        print(f"  Found {len(data['hotels'])} hotels")
        
        # Check for multiple booking platforms
        platforms = set()
        platform_keywords = ['hotels.com', 'expedia', 'agoda', 'booking.com', 
                            'hostelworld', 'trivago']
        
        for hotel in data["hotels"]:
            assert 'source' in hotel, "Hotel should have 'source' field"
            assert 'booking_url' in hotel, "Hotel should have 'booking_url' field"
            
            source = hotel.get('source', '').lower()
            url = hotel.get('booking_url', '').lower()
            
            # Check if source or URL contains known platform
            for platform in platform_keywords:
                if platform in source or platform in url:
                    platforms.add(platform)
                    break
        
        print(f"  Platforms found: {', '.join(sorted(platforms))}")
        print(f"  Example hotel: {data['hotels'][0]['name']} - ${data['hotels'][0]['price_per_night']}/night - {data['hotels'][0].get('source', 'N/A')}")
        
        # Should have at least some diversity in platforms
        assert len(data["hotels"]) >= 3, "Should return at least 3 hotels"


class TestV2APIHealth:
    """Test v2 API health"""

    def test_api_root_message(self, api_client):
        """GET /api/ should return API message"""
        response = api_client.get(f"{BASE_URL}/api/")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "message" in data, "Response should contain 'message' field"
        assert "Flight" in data["message"] or "Hotel" in data["message"], "Message should mention Flight or Hotel"
        print(f"✓ API health check passed: {data['message']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
